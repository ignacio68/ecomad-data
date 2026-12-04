import { join } from 'node:path'
import { z } from 'zod'
import {
	DATASET_PATH_PATTERN,
	PATH_MAX_LENGTH,
} from '../contracts/constants/manifest'
import {
	FILES_INDEX_MAX_BYTES,
	FILES_INDEX_MAX_COUNT,
	FILES_INDEX_PATH,
	MANIFEST_MAX_BYTES,
	MANIFEST_PATH,
	PAGES_BASE_URL,
	PAGES_HOSTS,
} from './constants/site'
import { HTTP_NOT_FOUND } from './constants/download'
import { download } from './download'
import { DownloadError } from './errors'
import { referenceManifest } from './reference'
import type { DownloadOptions } from './types/download'
import type { PublishedSite, ReadSiteFile } from './types/site'

const filesIndexSchema = z.object({
	files: z
		.array(
			z.object({
				path: z.string().max(PATH_MAX_LENGTH).regex(DATASET_PATH_PATTERN),
				lastListedAt: z.iso.datetime({ offset: true }),
			}),
		)
		.max(FILES_INDEX_MAX_COUNT),
})

// The published site on GitHub Pages: HTTPS to its host only.
export const pagesReader =
	(options: DownloadOptions = {}): ReadSiteFile =>
	async (path, maxBytes) => {
		try {
			const { bytes } = await download(new URL(path, PAGES_BASE_URL).href, {
				...options,
				maxBytes,
				allowedHosts: PAGES_HOSTS,
			})
			return bytes
		} catch (error) {
			if (error instanceof DownloadError && error.status === HTTP_NOT_FOUND) {
				return null
			}
			throw error
		}
	}

// A site built before in a local folder, to try a second run without Pages.
export const directoryReader =
	(dir: string): ReadSiteFile =>
	async (path, maxBytes) => {
		const file = Bun.file(join(dir, path))
		if (!(await file.exists())) return null
		if (file.size > maxBytes) {
			throw new Error(`${path} larger than ${maxBytes} bytes`)
		}
		return file.bytes()
	}

const readJson = async (
	read: ReadSiteFile,
	path: string,
	maxBytes: number,
): Promise<{ value: unknown } | null> => {
	const bytes = await read(path, maxBytes)
	if (bytes === null) return null
	try {
		const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
		return { value: JSON.parse(text) }
	} catch {
		throw new Error(`Published ${path} is not valid JSON`)
	}
}

// No manifest is the first publication; one that does not validate stops
// the run before anything is published.
export const readPublishedSite = async (
	read: ReadSiteFile,
): Promise<PublishedSite> => {
	const manifest = await readJson(read, MANIFEST_PATH, MANIFEST_MAX_BYTES)
	const index = await readJson(read, FILES_INDEX_PATH, FILES_INDEX_MAX_BYTES)
	const files = index === null ? null : filesIndexSchema.safeParse(index.value)
	if (files?.success === false) {
		throw new Error(`Published ${FILES_INDEX_PATH} is not a valid index`)
	}
	return {
		manifest: manifest === null ? null : referenceManifest(manifest.value),
		files: files?.data.files ?? [],
	}
}
