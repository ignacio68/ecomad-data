import type { Place } from '../contracts/validators/placeValidators'
import { buildPlaces } from './buildPlaces'
import { decodeText, parseCsv } from './parse'
import { checkCategories } from './quality'
import type {
	FetchedSource,
	PipelineResult,
	SourceReport,
} from './types/pipeline'
import type { CategoryOptions } from './types/quality'
import type { Source } from './types/source'
import { writeCategoryDatabases } from './writeDatabases'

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
	options: CategoryOptions = {
		referenceCounts: new Map(),
		acceptDrop: new Set(),
	},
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
	const checked = checkCategories(places, options)
	const databases = await writeCategoryDatabases(
		checked.flatMap(({ places, error }) => (error === null ? places : [])),
		outDir,
	)
	return {
		reports,
		categories: checked.map(({ places: _, ...report }) => report),
		databases,
		failed:
			reports.some(report => report.error !== null) ||
			checked.some(category => category.error !== null),
	}
}
