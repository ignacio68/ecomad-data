import { z } from 'zod'
import { DownloadError } from './errors.ts'

const ALLOWED_HOSTS: ReadonlySet<string> = new Set(['datos.madrid.es'])
const USER_AGENT = 'ecomad-data-pipeline'

export const DOWNLOAD_TIMEOUT_MS = 60_000
export const SOURCE_MAX_BYTES = 32 * 1024 * 1024
const METADATA_MAX_BYTES = 1024 * 1024
const MAX_ATTEMPTS = 3
const MAX_REDIRECTS = 5
const RETRY_DELAY_MS = 2_000

const HTTP_OK_MIN = 200
const HTTP_OK_MAX = 299
const HTTP_REDIRECT_MIN = 300
const HTTP_REDIRECT_MAX = 399
const HTTP_TOO_MANY_REQUESTS = 429
const HTTP_SERVER_ERROR_MIN = 500

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>

export interface DownloadOptions {
	fetcher?: Fetcher
	sleep?: (ms: number) => Promise<void>
	maxBytes?: number
	timeoutMs?: number
}

export interface Download {
	url: string
	status: number
	bytes: Uint8Array
	sha256: string
	lastModified: string | null
}

class RetryableError extends DownloadError {}

const checkUrl = (url: URL) => {
	if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) {
		throw new DownloadError(`URL not allowed: ${url.origin}`)
	}
	if (url.username || url.password || url.port) {
		throw new DownloadError(`URL not allowed: ${url.origin}`)
	}
}

const readBody = async (response: Response, maxBytes: number) => {
	const declared = Number(response.headers.get('content-length'))
	if (declared > maxBytes) {
		throw new DownloadError(`Response larger than ${maxBytes} bytes`)
	}
	if (!response.body) return new Uint8Array()
	const chunks: Uint8Array[] = []
	let total = 0
	for await (const chunk of response.body) {
		total += chunk.byteLength
		if (total > maxBytes) {
			throw new DownloadError(`Response larger than ${maxBytes} bytes`)
		}
		chunks.push(chunk)
	}
	return Buffer.concat(chunks)
}

const isRedirect = (status: number) =>
	status >= HTTP_REDIRECT_MIN && status <= HTTP_REDIRECT_MAX

const isOk = (status: number) => status >= HTTP_OK_MIN && status <= HTTP_OK_MAX

const isRetryableStatus = (status: number) =>
	status === HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_ERROR_MIN

const fetchOnce = async (
	startUrl: string,
	fetcher: Fetcher,
	timeoutMs: number,
) => {
	let url = new URL(startUrl)
	const signal = AbortSignal.timeout(timeoutMs)
	for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
		checkUrl(url)
		let response: Response
		try {
			response = await fetcher(url.href, {
				redirect: 'manual',
				signal,
				headers: { 'User-Agent': USER_AGENT },
			})
		} catch (error) {
			throw new RetryableError(
				`Request failed: ${error instanceof Error ? error.name : 'unknown error'}`,
			)
		}
		const { status } = response
		const location = response.headers.get('location')
		if (isRedirect(status) && location) {
			await response.body?.cancel()
			url = new URL(location, url)
			continue
		}
		if (!isOk(status)) {
			await response.body?.cancel()
			const ErrorType = isRetryableStatus(status)
				? RetryableError
				: DownloadError
			throw new ErrorType(`HTTP ${status}`, status)
		}
		return { url: url.href, status, response }
	}
	throw new DownloadError(`More than ${MAX_REDIRECTS} redirects`)
}

const wait = (ms: number) =>
	new Promise<void>(resolve => setTimeout(resolve, ms))

export const sha256Hex = (bytes: Uint8Array) =>
	new Bun.CryptoHasher('sha256').update(bytes).digest('hex')

export const download = async (
	url: string,
	{
		fetcher = fetch,
		sleep = wait,
		maxBytes = SOURCE_MAX_BYTES,
		timeoutMs = DOWNLOAD_TIMEOUT_MS,
	}: DownloadOptions = {},
): Promise<Download> => {
	for (let attempt = 1; ; attempt++) {
		try {
			const result = await fetchOnce(url, fetcher, timeoutMs)
			let bytes: Uint8Array
			try {
				bytes = await readBody(result.response, maxBytes)
			} catch (error) {
				if (error instanceof DownloadError) throw error
				throw new RetryableError('Response body could not be read')
			}
			return {
				url: result.url,
				status: result.status,
				bytes,
				sha256: sha256Hex(bytes),
				lastModified: result.response.headers.get('last-modified'),
			}
		} catch (error) {
			if (!(error instanceof RetryableError) || attempt >= MAX_ATTEMPTS) {
				throw error instanceof RetryableError
					? new DownloadError(error.message, error.status)
					: error
			}
			await sleep(RETRY_DELAY_MS * attempt)
		}
	}
}

const resourceShowSchema = z.object({
	success: z.literal(true),
	result: z.object({ last_modified: z.string().max(64).nullable() }),
})

const TIMEZONE_SUFFIX = /(Z|[+-]\d{2}:?\d{2})$/

// CKAN stores last_modified in UTC without a timezone.
const toIsoDate = (value: string, assumeUtc: boolean) => {
	const text = assumeUtc && !TIMEZONE_SUFFIX.test(value) ? `${value}Z` : value
	const date = new Date(text)
	return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export const sourceModifiedAt = async (
	lastModified: string | null,
	resourceShowUrl: string,
	options: DownloadOptions = {},
): Promise<string | null> => {
	const fromHeader = lastModified ? toIsoDate(lastModified, false) : null
	if (fromHeader) return fromHeader
	try {
		const { bytes } = await download(resourceShowUrl, {
			...options,
			maxBytes: METADATA_MAX_BYTES,
		})
		const { result } = resourceShowSchema.parse(
			JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)),
		)
		return result.last_modified ? toIsoDate(result.last_modified, true) : null
	} catch {
		// The date is informative: without it the data is still usable.
		return null
	}
}
