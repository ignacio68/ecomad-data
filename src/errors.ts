import type { PipelineResult } from './types/pipeline'

export class SourceError extends Error {
	override name = 'SourceError'
}

export class DownloadError extends SourceError {
	override name = 'DownloadError'

	constructor(
		message: string,
		readonly status: number | null = null,
	) {
		super(message)
	}
}

// Nothing is published; the pipeline result, if it ran, is kept for the
// summary and the issue.
export class SiteError extends Error {
	override name = 'SiteError'

	constructor(
		message: string,
		readonly pipeline: PipelineResult | null = null,
	) {
		super(message)
	}
}
