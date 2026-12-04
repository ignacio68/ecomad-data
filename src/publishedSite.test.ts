import { describe, expect, it } from 'bun:test'
import { pagesReader } from './publishedSite'
import type { Fetcher } from './types/download'

const noSleep = async () => {}

const reader = (respond: (url: string) => Response) => {
	const urls: string[] = []
	const fetcher: Fetcher = async url => {
		urls.push(url)
		return respond(url)
	}
	return { read: pagesReader({ fetcher, sleep: noSleep }), urls }
}

describe('pagesReader', () => {
	it('reads a file of the Pages site over HTTPS', async () => {
		const { read, urls } = reader(() => new Response('{}'))
		const bytes = await read('v1/manifest.json', 10)
		expect(new TextDecoder().decode(bytes ?? undefined)).toBe('{}')
		expect(urls).toEqual([
			'https://ignacio68.github.io/ecomad-data/v1/manifest.json',
		])
	})

	it('gives null for a file that is not published', async () => {
		const { read } = reader(() => new Response(null, { status: 404 }))
		expect(await read('v1/manifest.json', 10)).toBeNull()
	})

	it('fails on any other error, so a run never takes it as the first one', async () => {
		const { read, urls } = reader(() => new Response(null, { status: 503 }))
		await expect(read('v1/manifest.json', 10)).rejects.toThrow('HTTP 503')
		expect(urls).toHaveLength(3)
	})

	it('rejects a file over the size limit', async () => {
		const { read } = reader(() => new Response('{"a":1}'))
		await expect(read('v1/manifest.json', 3)).rejects.toThrow(
			'larger than 3 bytes',
		)
	})

	it('rejects a redirect to another host', async () => {
		const { read, urls } = reader(
			() =>
				new Response(null, {
					status: 302,
					headers: { location: 'https://datos.madrid.es/x' },
				}),
		)
		await expect(read('v1/manifest.json', 10)).rejects.toThrow(
			'URL not allowed',
		)
		expect(urls).toHaveLength(1)
	})
})
