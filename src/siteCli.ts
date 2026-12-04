// bun site [--site <dir>] [--previous <dir>] [--config <path>]
//   [--file <sourceId>=<path>]... [--accept-drop <category>]...
//   [--summary <path>] [--github-output <path>]
// Builds the GitHub Pages site in a folder; it publishes nothing.
import { randomUUID } from 'node:crypto'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { REMOTE_CONFIG_PATH } from './constants/site'
import { SiteError } from './errors'
import { parseLocalFiles, sourceFetcher } from './fetchSource'
import { directoryReader, pagesReader } from './publishedSite'
import { buildSite } from './site'
import { formatIssue, formatSiteSummary } from './siteReport'
import { SOURCES } from './sources/registry'
import { escapeText, formatSummary } from './summary'
import type { PipelineResult } from './types/pipeline'
import type { SiteBuild } from './types/site'

const { values } = parseArgs({
	options: {
		site: { type: 'string', default: join('out', 'site') },
		previous: { type: 'string' },
		config: { type: 'string', default: REMOTE_CONFIG_PATH },
		file: { type: 'string', multiple: true, default: [] },
		'accept-drop': { type: 'string', multiple: true, default: [] },
		summary: { type: 'string' },
		'github-output': { type: 'string' },
	},
})

// The site folder is emptied before the files of the previous site are read.
if (values.previous && resolve(values.previous) === resolve(values.site)) {
	console.error('--previous and --site must be different folders')
	process.exit(1)
}

const workDir = mkdtempSync(join(tmpdir(), 'ecomad-site-'))
let build: SiteBuild | null = null
let error: string | null = null
let pipeline: PipelineResult | null = null
try {
	build = await buildSite({
		siteDir: values.site,
		workDir,
		generatedAt: new Date(),
		config: await Bun.file(values.config).json(),
		readPublished: values.previous
			? directoryReader(values.previous)
			: pagesReader(),
		sources: SOURCES,
		fetchSource: sourceFetcher(parseLocalFiles(values.file)),
		acceptDrop: values['accept-drop'],
	})
} catch (caught) {
	error = caught instanceof Error ? caught.message : 'Unknown error'
	if (caught instanceof SiteError) pipeline = caught.pipeline
} finally {
	rmSync(workDir, { recursive: true, force: true })
}

const summary = build
	? `${formatSummary(build.pipeline)}\n${formatSiteSummary(build)}`
	: `${pipeline ? `${formatSummary(pipeline)}\n` : ''}## Publication\n\nNothing is published: ${escapeText(error ?? '')}\n`
process.stdout.write(summary)
if (values.summary) appendFileSync(values.summary, summary)

const failed = build === null || build.failed
if (values['github-output']) {
	// A random delimiter, so no text of the body can end the value early.
	const delimiter = `EOF_${randomUUID()}`
	appendFileSync(
		values['github-output'],
		[
			`ready=${build !== null}`,
			`issue<<${delimiter}`,
			failed ? formatIssue(build, error, build?.pipeline ?? pipeline) : '',
			delimiter,
			'',
		].join('\n'),
	)
}
if (failed) process.exit(1)
