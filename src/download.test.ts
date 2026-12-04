import { describe, expect, it } from 'bun:test'
import { download, sourceModifiedAt } from './download'
import { DownloadError } from './errors'
import type { Fetcher } from './types/download'

const URL_OK = 'https://datos.madrid.es/dataset/x/resource/y/download'
const RESOURCE_SHOW = 'https://datos.madrid.es/api/3/action/resource_show?id=y'
const SHA256_OF_ABC =
	'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'

const noSleep = async () => {}

const fakeFetch = (respond: (url: string) => Response) => {
	const calls: { url: string; init: RequestInit }[] = []
	const fetcher: Fetcher = async (url, init) => {
		calls.push({ url, init })
		return respond(url)
	}
	return { fetcher, calls }
}

const redirect = (location: string) =>
	new Response(null, { status: 302, headers: { location } })

describe('download', () => {
	it('returns status, bytes, sha256 and Last-Modified', async () => {
		const { fetcher, calls } = fakeFetch(
			() =>
				new Response('abc', {
					headers: { 'last-modified': 'Fri, 16 Oct 2026 10:22:45 GMT' },
				}),
		)
		const result = await download(URL_OK, { fetcher, sleep: noSleep })
		expect(result).toMatchObject({
			url: URL_OK,
			status: 200,
			sha256: SHA256_OF_ABC,
			lastModified: 'Fri, 16 Oct 2026 10:22:45 GMT',
		})
		expect(new TextDecoder().decode(result.bytes)).toBe('abc')
		expect(calls[0].init).toMatchObject({
			redirect: 'manual',
			headers: { 'User-Agent': 'ecomad-data-pipeline' },
		})
	})

	it.each([
		['plain HTTP', 'http://datos.madrid.es/x'],
		['another host', 'https://example.com/x'],
		['a look-alike host', 'https://datos.madrid.es.example.com/x'],
		['credentials in the URL', 'https://user:pass@datos.madrid.es/x'],
		['another port', 'https://datos.madrid.es:8443/x'],
	])('rejects %s without a request', async (_, url) => {
		const { fetcher, calls } = fakeFetch(() => new Response('abc'))
		await expect(download(url, { fetcher, sleep: noSleep })).rejects.toThrow(
			DownloadError,
		)
		expect(calls).toHaveLength(0)
	})

	it('takes other allowed hosts instead of the portal', async () => {
		const { fetcher, calls } = fakeFetch(() => new Response('abc'))
		const allowedHosts = new Set(['example.github.io'])
		const result = await download('https://example.github.io/v1/a.json', {
			fetcher,
			allowedHosts,
		})
		expect(result.status).toBe(200)
		await expect(download(URL_OK, { fetcher, allowedHosts })).rejects.toThrow(
			'URL not allowed',
		)
		expect(calls).toHaveLength(1)
	})

	it('follows redirects inside the allowed hosts', async () => {
		const { fetcher, calls } = fakeFetch(url =>
			url === URL_OK ? redirect('/files/data.csv') : new Response('abc'),
		)
		const result = await download(URL_OK, { fetcher, sleep: noSleep })
		expect(result.url).toBe('https://datos.madrid.es/files/data.csv')
		expect(calls).toHaveLength(2)
	})

	it.each([
		['another host', 'https://example.com/data.csv'],
		['plain HTTP', 'http://datos.madrid.es/data.csv'],
	])('rejects a redirect to %s', async (_, location) => {
		const { fetcher, calls } = fakeFetch(() => redirect(location))
		await expect(download(URL_OK, { fetcher, sleep: noSleep })).rejects.toThrow(
			'URL not allowed',
		)
		expect(calls).toHaveLength(1)
	})

	it('stops after too many redirects', async () => {
		const { fetcher } = fakeFetch(() => redirect(URL_OK))
		await expect(download(URL_OK, { fetcher, sleep: noSleep })).rejects.toThrow(
			'redirects',
		)
	})

	it('rejects a body over the size limit, declared or not', async () => {
		const declared = fakeFetch(
			() => new Response('abcd', { headers: { 'content-length': '4' } }),
		)
		await expect(
			download(URL_OK, { fetcher: declared.fetcher, maxBytes: 3 }),
		).rejects.toThrow('larger than 3 bytes')
		const streamed = fakeFetch(
			() =>
				new Response(
					new ReadableStream({
						start(controller) {
							controller.enqueue(new Uint8Array([1, 2]))
							controller.enqueue(new Uint8Array([3, 4]))
							controller.close()
						},
					}),
				),
		)
		await expect(
			download(URL_OK, { fetcher: streamed.fetcher, maxBytes: 3 }),
		).rejects.toThrow('larger than 3 bytes')
	})

	it('retries server errors a limited number of times', async () => {
		const { fetcher, calls } = fakeFetch(
			() => new Response(null, { status: 503 }),
		)
		const error = await download(URL_OK, { fetcher, sleep: noSleep }).catch(
			(caught: unknown) => caught,
		)
		expect(error).toBeInstanceOf(DownloadError)
		expect((error as DownloadError).status).toBe(503)
		expect(calls).toHaveLength(3)
	})

	it('recovers when a retry succeeds', async () => {
		let attempts = 0
		const fetcher: Fetcher = async () => {
			attempts++
			if (attempts === 1) throw new TypeError('network down')
			return new Response('abc')
		}
		const result = await download(URL_OK, { fetcher, sleep: noSleep })
		expect(result.status).toBe(200)
		expect(attempts).toBe(2)
	})

	it('does not retry a client error', async () => {
		const { fetcher, calls } = fakeFetch(
			() => new Response(null, { status: 403 }),
		)
		await expect(download(URL_OK, { fetcher, sleep: noSleep })).rejects.toThrow(
			'HTTP 403',
		)
		expect(calls).toHaveLength(1)
	})

	it('gives up when the server does not answer in time', async () => {
		const fetcher: Fetcher = (_, init) =>
			new Promise((_resolve, reject) => {
				init.signal?.addEventListener('abort', () =>
					reject(new DOMException('Timed out', 'TimeoutError')),
				)
			})
		await expect(
			download(URL_OK, { fetcher, sleep: noSleep, timeoutMs: 5 }),
		).rejects.toThrow('TimeoutError')
	})
})

describe('sourceModifiedAt', () => {
	it('uses Last-Modified when there is one', async () => {
		const { fetcher, calls } = fakeFetch(() => new Response('{}'))
		expect(
			await sourceModifiedAt('Fri, 16 Oct 2026 10:22:45 GMT', RESOURCE_SHOW, {
				fetcher,
			}),
		).toBe('2026-10-16T10:22:45.000Z')
		expect(calls).toHaveLength(0)
	})

	it('falls back to last_modified of resource_show, in UTC', async () => {
		const { fetcher } = fakeFetch(() =>
			Response.json({
				success: true,
				result: { last_modified: '2026-10-16T10:22:44.896155' },
			}),
		)
		expect(await sourceModifiedAt(null, RESOURCE_SHOW, { fetcher })).toBe(
			'2026-10-16T10:22:44.896Z',
		)
	})

	it('returns null when resource_show is not usable', async () => {
		const { fetcher } = fakeFetch(() => new Response('<html>'))
		expect(await sourceModifiedAt(null, RESOURCE_SHOW, { fetcher })).toBeNull()
	})
})
