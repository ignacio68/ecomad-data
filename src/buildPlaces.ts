import { type Place, placeSchema } from '../contracts/placeValidators.ts'
import { SourceError } from './errors.ts'
import type { Source } from './sources/types.ts'

export const MAX_DISCARDED_RATIO = 0.02

export interface SourcePlaces {
	rowsRead: number
	invalidRows: number
	invalidPlaceRows: number
	discardedRows: number
	places: Place[]
}

export const buildPlaces = (
	source: Source,
	records: readonly unknown[],
): SourcePlaces => {
	if (records.length === 0) throw new SourceError('Source has no rows')
	const validRows: unknown[] = []
	for (const record of records) {
		const parsed = source.rowSchema.safeParse(record)
		if (parsed.success) validRows.push(parsed.data)
	}
	const places: Place[] = []
	let invalidPlaceRows = 0
	for (const { place, rowCount } of source.mapRows(validRows)) {
		const parsed = placeSchema.safeParse(place)
		if (parsed.success) places.push(parsed.data)
		else invalidPlaceRows += rowCount
	}
	const invalidRows = records.length - validRows.length
	const discardedRows = invalidRows + invalidPlaceRows
	if (discardedRows / records.length > MAX_DISCARDED_RATIO) {
		throw new SourceError(
			`${discardedRows} of ${records.length} rows discarded, more than ${MAX_DISCARDED_RATIO * 100} %`,
		)
	}
	return {
		rowsRead: records.length,
		invalidRows,
		invalidPlaceRows,
		discardedRows,
		places,
	}
}
