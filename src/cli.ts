// bun pipeline [--out <dir>] [--file <sourceId>=<path>]... [--summary <path>]
//   [--reference <manifest.json>] [--accept-drop <category>]...
import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { MANIFEST_MAX_BYTES } from './constants/site'
import { download, sha256Hex, sourceModifiedAt } from './download'
import { runPipeline } from './pipeline'
import { checkAcceptDrop, referenceCounts } from './reference'
import { SOURCES } from './sources/registry'
import type { FetchedSource } from './types/pipeline'
import type { Source } from './types/source'
import { formatSummary } from './summary'

const { values } = parseArgs({
	options: {
		out: { type: 'string', default: 'out' },
		file: { type: 'string', multiple: true, default: [] },
		summary: { type: 'string' },
		reference: { type: 'string' },
		'accept-drop': { type: 'string', multiple: true, default: [] },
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

const readReference = async (path: string) => {
	const file = Bun.file(path)
	if (file.size > MANIFEST_MAX_BYTES) {
		throw new Error(`Reference larger than ${MANIFEST_MAX_BYTES} bytes`)
	}
	return referenceCounts(await file.json())
}

const readOptions = async () => {
	const counts = values.reference
		? await readReference(values.reference)
		: new Map<string, number>()
	const acceptDrop = new Set(values['accept-drop'])
	checkAcceptDrop(acceptDrop, counts)
	return { referenceCounts: counts, acceptDrop }
}

// A wrong option is the caller's mistake: a message, not a stack trace.
const options = await readOptions().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error))
	process.exit(1)
})

mkdirSync(values.out, { recursive: true })
const result = await runPipeline(SOURCES, fetchSource, values.out, options)
const summary = formatSummary(result)
process.stdout.write(summary)
if (values.summary) appendFileSync(values.summary, summary)
if (result.failed) process.exit(1)
