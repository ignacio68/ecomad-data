import {
	type Place,
	placeSchema,
} from '../contracts/validators/placeValidators'
import { MAX_DISCARDED_RATIO } from './constants/pipeline'
import { SourceError } from './errors'
import type { SourcePlaces } from './types/pipeline'
import type { Source } from './types/source'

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
	const warnings: string[] = []
	let invalidPlaceRows = 0
	for (const { place, rowCount, warning } of source.mapRows(validRows)) {
		const parsed = placeSchema.safeParse(place)
		if (!parsed.success) {
			invalidPlaceRows += rowCount
			continue
		}
		places.push(parsed.data)
		if (warning) warnings.push(`${parsed.data.id}: ${warning}`)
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
		warnings,
		places,
	}
}
