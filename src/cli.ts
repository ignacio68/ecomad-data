// bun pipeline [--out <dir>] [--file <sourceId>=<path>]... [--summary <path>]
//   [--reference <manifest.json>] [--accept-drop <category>]...
import { appendFileSync, mkdirSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { MANIFEST_MAX_BYTES } from './constants/site'
import { parseLocalFiles, sourceFetcher } from './fetchSource'
import { runPipeline } from './pipeline'
import { checkAcceptDrop, referenceCounts } from './reference'
import { SOURCES } from './sources/registry'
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

const fetchSource = sourceFetcher(parseLocalFiles(values.file))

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
