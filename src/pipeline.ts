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

// ISO dates in UTC compare as text.
const latestModifiedAt = (
	byCategory: Map<string, string>,
	places: readonly Place[],
	modifiedAt: string,
) => {
	for (const { properties } of places) {
		const latest = byCategory.get(properties.category)
		if (latest === undefined || modifiedAt > latest) {
			byCategory.set(properties.category, modifiedAt)
		}
	}
}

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
	const failedSourcesByCategory = new Map<string, string[]>()
	const modifiedAtByCategory = new Map<string, string>()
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
			if (fetched.sourceModifiedAt !== null) {
				latestModifiedAt(
					modifiedAtByCategory,
					sourcePlaces,
					fetched.sourceModifiedAt,
				)
			}
		} catch (error) {
			report.httpStatus ??= errorStatus(error)
			report.error = error instanceof Error ? error.message : 'Unknown error'
			for (const category of source.categories) {
				const failed = failedSourcesByCategory.get(category)
				if (failed) failed.push(source.id)
				else failedSourcesByCategory.set(category, [source.id])
			}
		}
	}
	const checked = checkCategories(places, options, failedSourcesByCategory)
	const written = await writeCategoryDatabases(
		checked.flatMap(({ places, error }) => (error === null ? places : [])),
		outDir,
	)
	return {
		reports,
		categories: checked.map(({ places: _, ...report }) => report),
		databases: written.map(database => ({
			...database,
			sourceModifiedAt: modifiedAtByCategory.get(database.category) ?? null,
		})),
		failed:
			reports.some(report => report.error !== null) ||
			checked.some(category => category.error !== null),
	}
}
