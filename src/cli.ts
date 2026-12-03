// bun pipeline [--out <dir>] [--file <sourceId>=<path>]... [--summary <path>]
import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { download, sha256Hex, sourceModifiedAt } from './download'
import { runPipeline } from './pipeline'
import { SOURCES } from './sources/registry'
import type { FetchedSource } from './types/pipeline'
import type { Source } from './types/source'
import { formatSummary } from './summary'

const { values } = parseArgs({
	options: {
		out: { type: 'string', default: 'out' },
		file: { type: 'string', multiple: true, default: [] },
		summary: { type: 'string' },
	},
})

const localFiles = new Map(
	values.file.map(entry => {
		const separator = entry.indexOf('=')
		if (separator < 1) throw new Error(`Invalid --file ${entry}`)
		return [entry.slice(0, separator), entry.slice(separator + 1)]
	}),
)

const readLocalFile = async (path: string): Promise<FetchedSource> => {
	const bytes = await Bun.file(path).bytes()
	return {
		httpStatus: null,
		bytes,
		sha256: sha256Hex(bytes),
		sourceModifiedAt: null,
	}
}

const fetchSource = async (source: Source): Promise<FetchedSource> => {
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

mkdirSync(values.out, { recursive: true })
const result = await runPipeline(SOURCES, fetchSource, values.out)
const summary = formatSummary(result)
process.stdout.write(summary)
if (values.summary) appendFileSync(values.summary, summary)
if (result.failed) process.exit(1)
