import type { Place } from '../contracts/placeValidators.ts'
import { buildPlaces, type SourcePlaces } from './buildPlaces.ts'
import { decodeText, parseCsv } from './parse.ts'
import type { Source } from './sources/types.ts'
import {
	type CategoryDatabase,
	writeCategoryDatabases,
} from './writeDatabases.ts'

export interface FetchedSource {
	httpStatus: number | null
	bytes: Uint8Array
	sha256: string
	sourceModifiedAt: string | null
}

export interface SourceReport {
	sourceId: string
	httpStatus: number | null
	bytes: number | null
	sha256: string | null
	sourceModifiedAt: string | null
	result: Omit<SourcePlaces, 'places'> | null
	error: string | null
}

export interface PipelineResult {
	reports: SourceReport[]
	databases: CategoryDatabase[]
	failed: boolean
}

export const processSource = (source: Source, bytes: Uint8Array) =>
	buildPlaces(
		source,
		parseCsv(decodeText(bytes, source.encoding), source).records,
	)

const emptyReport = (sourceId: string): SourceReport => ({
	sourceId,
	httpStatus: null,
	bytes: null,
	sha256: null,
	sourceModifiedAt: null,
	result: null,
	error: null,
})

const errorStatus = (error: unknown) =>
	error instanceof Error &&
	'status' in error &&
	typeof error.status === 'number'
		? error.status
		: null

export const runPipeline = async (
	sources: readonly Source[],
	fetchSource: (source: Source) => Promise<FetchedSource>,
	outDir: string,
): Promise<PipelineResult> => {
	const reports: SourceReport[] = []
	const places: Place[] = []
	for (const source of sources) {
		const report = emptyReport(source.id)
		reports.push(report)
		try {
			const fetched = await fetchSource(source)
			report.httpStatus = fetched.httpStatus
			report.bytes = fetched.bytes.byteLength
			report.sha256 = fetched.sha256
			report.sourceModifiedAt = fetched.sourceModifiedAt
			const { places: sourcePlaces, ...result } = processSource(
				source,
				fetched.bytes,
			)
			report.result = result
			places.push(...sourcePlaces)
		} catch (error) {
			report.httpStatus ??= errorStatus(error)
			report.error = error instanceof Error ? error.message : 'Unknown error'
		}
	}
	const databases = await writeCategoryDatabases(places, outDir)
	return {
		reports,
		databases,
		failed: reports.some(report => report.error !== null),
	}
}
