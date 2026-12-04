import {
	type Place,
	placeSchema,
	placeToRow,
} from '../contracts/validators/placeValidators'
import { isInsideMadrid } from './boundary'
import { MAX_DISCARDED_RATIO } from './constants/pipeline'
import { MAX_GROUP_SPREAD_M } from './constants/quality'
import { SourceError } from './errors'
import { cleanText } from './places'
import { maxDistanceM } from './quality'
import type { SourcePlaces } from './types/pipeline'
import type { Source } from './types/source'

const withCleanTexts = (place: Place): Place => ({
	...place,
	properties: {
		...place.properties,
		name: cleanText(place.properties.name),
		address: cleanText(place.properties.address),
	},
})

// The v1 only publishes points; for other geometries the row keeps the
// centre of their bounding box.
const isPlaceInsideMadrid = (place: Place) => {
	const { lng, lat } = placeToRow(place)
	return isInsideMadrid([lng, lat])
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
	const warnings: string[] = []
	let invalidPlaceRows = 0
	let outsideRows = 0
	for (const { place, rowPositions, warning } of source.mapRows(validRows)) {
		const parsed = placeSchema.safeParse(withCleanTexts(place))
		if (!parsed.success) {
			invalidPlaceRows += rowPositions.length
			continue
		}
		const { category } = parsed.data.properties
		if (!source.categories.includes(category)) {
			throw new SourceError(
				`Category ${category} is not declared by the source`,
			)
		}
		if (!isPlaceInsideMadrid(parsed.data)) {
			outsideRows += rowPositions.length
			continue
		}
		places.push(parsed.data)
		const { id } = parsed.data
		if (warning) warnings.push(`${id}: ${warning}`)
		const spread = maxDistanceM(rowPositions)
		if (spread > MAX_GROUP_SPREAD_M) {
			warnings.push(
				`${id}: ${rowPositions.length} rows up to ${Math.round(spread)} m apart`,
			)
		}
	}
	const invalidRows = records.length - validRows.length
	const discardedRows = invalidRows + invalidPlaceRows + outsideRows
	if (discardedRows / records.length > MAX_DISCARDED_RATIO) {
		throw new SourceError(
			`${discardedRows} of ${records.length} rows discarded, more than ${MAX_DISCARDED_RATIO * 100} % (${invalidRows} invalid rows, ${invalidPlaceRows} in invalid places, ${outsideRows} outside Madrid)`,
		)
	}
	return {
		rowsRead: records.length,
		invalidRows,
		invalidPlaceRows,
		outsideRows,
		discardedRows,
		warnings,
		places,
	}
}
