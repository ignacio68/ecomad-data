import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import {
	DATASET_MAX_BYTES,
	DATASET_PATH_PATTERN,
} from '../contracts/constants/manifest'
import {
	type RemoteConfig,
	remoteConfigSchema,
} from '../contracts/validators/manifestValidators'
import {
	FILES_INDEX_PATH,
	MANIFEST_PATH,
	SITE_MAX_BYTES,
	SITE_VERSION_DIR,
} from './constants/site'
import { sha256Hex } from './download'
import { SiteError } from './errors'
import { buildManifest, datasetPath } from './manifest'
import { runPipeline } from './pipeline'
import { readPublishedSite } from './publishedSite'
import { checkAcceptDrop, countsOf } from './reference'
import { retainedFiles } from './retention'
import type { PipelineResult } from './types/pipeline'
import type {
	PublishedFile,
	PublishedSite,
	ReadSiteFile,
	SiteBuild,
	SiteOptions,
} from './types/site'

const parseConfig = (input: unknown) => {
	const result = remoteConfigSchema.safeParse(input)
	if (result.success) return result.data
	const paths = result.error.issues.map(({ path }) => path.join('.') || '-')
	throw new Error(`Remote config does not validate (${paths.join(', ')})`)
}

// A published file is only kept if its bytes still match the hash in its
// name.
const readPublishedFile = async (read: ReadSiteFile, path: string) => {
	const bytes = await read(path, DATASET_MAX_BYTES)
	if (bytes === null) throw new Error('not published')
	if (sha256Hex(bytes) !== DATASET_PATH_PATTERN.exec(path)?.[2]) {
		throw new Error('bytes do not match the hash in the name')
	}
	return bytes
}

// Only a folder that holds a site, or nothing, is emptied: a wrong --site
// never deletes anything else.
const clearSiteDir = (siteDir: string) => {
	if (!existsSync(siteDir)) return
	if (readdirSync(siteDir).some(entry => entry !== SITE_VERSION_DIR)) {
		throw new Error(`${siteDir} is not empty and is not a site folder`)
	}
	rmSync(siteDir, { recursive: true })
}

const errorMessage = (error: unknown) =>
	error instanceof Error ? error.message : 'Unknown error'

interface AssembleInput {
	siteDir: string
	generatedAt: Date
	config: RemoteConfig
	readPublished: ReadSiteFile
	previous: PublishedSite
	pipeline: PipelineResult
	siteMaxBytes: number
}

const assembleSite = async ({
	siteDir,
	generatedAt,
	config,
	readPublished,
	previous,
	pipeline,
	siteMaxBytes,
}: AssembleInput): Promise<SiteBuild> => {
	const { manifest, keptCategories } = buildManifest({
		generatedAt: generatedAt.toISOString(),
		config,
		pipeline,
		previous: previous.manifest,
	})

	// Only this run's databases: a file left in workDir by another run is
	// never published.
	const writtenPaths = new Map(
		pipeline.databases.map(db => [
			datasetPath(db.category, db.sha256),
			db.path,
		]),
	)
	const manifestPaths = new Set(manifest.datasets.map(({ path }) => path))
	clearSiteDir(siteDir)
	mkdirSync(join(siteDir, SITE_VERSION_DIR), { recursive: true })
	const files: PublishedFile[] = []
	const errors: string[] = []
	let siteBytes = 0
	for (const file of retainedFiles(previous, manifest, generatedAt)) {
		const writtenPath = writtenPaths.get(file.path)
		let bytes: Uint8Array
		try {
			bytes = writtenPath
				? await Bun.file(writtenPath).bytes()
				: await readPublishedFile(readPublished, file.path)
		} catch (error) {
			const message = `${file.path}: ${errorMessage(error)}`
			if (manifestPaths.has(file.path)) throw new Error(message)
			errors.push(`Not kept, ${message}`)
			continue
		}
		await Bun.write(join(siteDir, file.path), bytes)
		files.push(file)
		siteBytes += bytes.byteLength
	}

	for (const [path, content] of [
		[MANIFEST_PATH, manifest],
		[FILES_INDEX_PATH, { files }],
	] as const) {
		siteBytes += await Bun.write(join(siteDir, path), JSON.stringify(content))
	}
	if (siteBytes > siteMaxBytes) {
		throw new Error(`Site of ${siteBytes} bytes, more than ${siteMaxBytes}`)
	}
	return {
		pipeline,
		manifest,
		keptCategories,
		files,
		siteBytes,
		errors,
		failed: pipeline.failed || errors.length > 0,
	}
}

// Builds in siteDir what GitHub Pages publishes: the new manifest, its
// files and the files of earlier manifests kept for RETENTION_MS. Throws,
// and nothing is published, if the config, the published manifest or a
// file of the new manifest is wrong.
export const buildSite = async ({
	siteDir,
	workDir,
	generatedAt,
	config: configInput,
	readPublished,
	sources,
	fetchSource,
	acceptDrop: acceptDropInput,
	siteMaxBytes = SITE_MAX_BYTES,
}: SiteOptions): Promise<SiteBuild> => {
	const config = parseConfig(configInput)
	const previous = await readPublishedSite(readPublished)
	const referenceCounts = previous.manifest
		? countsOf(previous.manifest)
		: new Map<string, number>()
	const acceptDrop = new Set(acceptDropInput)
	checkAcceptDrop(acceptDrop, referenceCounts)

	const pipeline = await runPipeline(sources, fetchSource, workDir, {
		referenceCounts,
		acceptDrop,
	})
	try {
		return await assembleSite({
			siteDir,
			generatedAt,
			config,
			readPublished,
			previous,
			pipeline,
			siteMaxBytes,
		})
	} catch (error) {
		// The pipeline report still helps to see what went wrong.
		throw new SiteError(errorMessage(error), pipeline)
	}
}
