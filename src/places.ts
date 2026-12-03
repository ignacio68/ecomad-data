import type { Place } from '../contracts/validators/placeValidators'
import { RECYCLING_LAYER } from './constants/places'
import type { PointPlaceFields } from './types/places'

export const textOrNull = (text: string) => {
	const trimmed = text.trim()
	return trimmed === '' ? null : trimmed
}

export const recyclingPoint = ({
	id,
	source,
	category,
	lng,
	lat,
	name,
	address,
	districtCode,
	neighborhoodCode,
	attributes,
}: PointPlaceFields): Place => ({
	type: 'Feature',
	id,
	geometry: { type: 'Point', coordinates: [lng, lat] },
	properties: {
		layer: RECYCLING_LAYER,
		category,
		name,
		address,
		districtCode,
		neighborhoodCode,
		source,
		attributes,
	},
})
