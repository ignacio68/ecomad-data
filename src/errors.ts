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
