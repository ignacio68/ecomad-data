import type {
	ManifestV1,
	RemoteConfig,
} from '../../contracts/validators/manifestValidators'
import type { FetchedSource, PipelineResult } from './pipeline'
import type { Source } from './source'

export interface PublishedFile {
	path: string
	// Last time the file was in the live manifest (ISO 8601).
	lastListedAt: string
}

export interface PublishedSite {
	// null: nothing published yet, the first publication.
	manifest: ManifestV1 | null
	files: PublishedFile[]
}

// A file of the published site, or null when it does not exist.
export type ReadSiteFile = (
	path: string,
	maxBytes: number,
) => Promise<Uint8Array | null>

export interface SiteOptions {
	siteDir: string
	// Where the pipeline writes this run's databases.
	workDir: string
	generatedAt: Date
	// Contents of the versioned remote config, still to validate.
	config: unknown
	readPublished: ReadSiteFile
	sources: readonly Source[]
	fetchSource: (source: Source) => Promise<FetchedSource>
	acceptDrop: readonly string[]
	siteMaxBytes?: number
}

export interface SiteBuild {
	pipeline: PipelineResult
	manifest: ManifestV1
	// Categories whose manifest entry comes from the previous manifest.
	keptCategories: string[]
	files: PublishedFile[]
	siteBytes: number
	// Older files that could not be kept; the new manifest has all its files.
	errors: string[]
	failed: boolean
}

export interface ManifestInput {
	generatedAt: string
	config: RemoteConfig
	pipeline: PipelineResult
	previous: ManifestV1 | null
}

export interface AssembleInput {
	siteDir: string
	generatedAt: Date
	config: RemoteConfig
	readPublished: ReadSiteFile
	previous: PublishedSite
	pipeline: PipelineResult
	siteMaxBytes: number
}
