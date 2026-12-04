import type { Place } from '../../contracts/validators/placeValidators'
import type { CategoryReport } from './quality'

export interface SourcePlaces {
	rowsRead: number
	invalidRows: number
	invalidPlaceRows: number
	// Rows of valid places outside the municipality of Madrid.
	outsideRows: number
	discardedRows: number
	// One line per valid place with a warning: '<place id>: <warning>'.
	warnings: string[]
	places: Place[]
}

export interface ParsedCsv {
	header: string[]
	records: Record<string, unknown>[]
}

export interface WrittenDatabase {
	category: string
	layer: string
	path: string
	count: number
	bytes: number
	sha256: string
}

export interface CategoryDatabase extends WrittenDatabase {
	// Latest modification date of the sources of the category, if any gives it.
	sourceModifiedAt: string | null
}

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
	categories: CategoryReport[]
	databases: CategoryDatabase[]
	failed: boolean
}
