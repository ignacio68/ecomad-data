import { join } from 'node:path'
import { download, sha256Hex, sourceModifiedAt } from './download'
import type { FetchedSource } from './types/pipeline'
import type { Source } from './types/source'

const readLocalFile = async (path: string): Promise<FetchedSource> => {
	const bytes = await Bun.file(path).bytes()
	return {
		httpStatus: null,
		bytes,
		sha256: sha256Hex(bytes),
		sourceModifiedAt: null,
	}
}

// --file <sourceId>=<path>, repeated.
export const parseLocalFiles = (entries: readonly string[]) =>
	new Map(
		entries.map(entry => {
			const separator = entry.indexOf('=')
			if (separator < 1) throw new Error(`Invalid --file ${entry}`)
			return [entry.slice(0, separator), entry.slice(separator + 1)]
		}),
	)

// A local file given for the source, the copy in the repo or the portal.
export const sourceFetcher =
	(localFiles: ReadonlyMap<string, string>) =>
	async (source: Source): Promise<FetchedSource> => {
		const localPath = localFiles.get(source.id)
		if (localPath) return readLocalFile(localPath)
		if (source.origin === 'bundled') {
			return readLocalFile(join(import.meta.dir, '..', source.bundledPath))
		}
		const result = await download(source.downloadUrl)
		return {
			httpStatus: result.status,
			bytes: result.bytes,
			sha256: result.sha256,
			sourceModifiedAt: await sourceModifiedAt(
				result.lastModified,
				source.resourceShowUrl,
			),
		}
	}
