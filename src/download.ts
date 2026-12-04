import { z } from 'zod'
import {
	ALLOWED_HOSTS,
	DOWNLOAD_TIMEOUT_MS,
	HTTP_OK_MAX,
	HTTP_OK_MIN,
	HTTP_REDIRECT_MAX,
	HTTP_REDIRECT_MIN,
	HTTP_SERVER_ERROR_MIN,
	HTTP_TOO_MANY_REQUESTS,
	MAX_ATTEMPTS,
	MAX_REDIRECTS,
	METADATA_MAX_BYTES,
	RETRY_DELAY_MS,
	SOURCE_MAX_BYTES,
	TIMEZONE_SUFFIX,
	USER_AGENT,
} from './constants/download'
import { DownloadError } from './errors'
import type { Download, DownloadOptions, Fetcher } from './types/download'

class RetryableError extends DownloadError {}

const checkUrl = (url: URL, allowedHosts: ReadonlySet<string>) => {
	if (url.protocol !== 'https:' || !allowedHosts.has(url.hostname)) {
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
	allowedHosts: ReadonlySet<string>,
) => {
	let url = new URL(startUrl)
	const signal = AbortSignal.timeout(timeoutMs)
	for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
		checkUrl(url, allowedHosts)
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
		allowedHosts = ALLOWED_HOSTS,
	}: DownloadOptions = {},
): Promise<Download> => {
	for (let attempt = 1; ; attempt++) {
		try {
			const result = await fetchOnce(url, fetcher, timeoutMs, allowedHosts)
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
