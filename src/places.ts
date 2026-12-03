import type { Place } from '../contracts/validators/placeValidators'
import { RECYCLING_LAYER } from './constants/places'
import {
	DOUBLED_QUOTE,
	SPACE_BEFORE_COMMA,
	WHITESPACE_RUN,
} from './constants/quality'
import type { PointPlaceFields } from './types/places'

export const textOrNull = (text: string) => {
	const trimmed = text.trim()
	return trimmed === '' ? null : trimmed
}

// Name or address as published: quotes escaped twice by the source become
// one, runs of spaces (also no-break ones) a single space, and a space
// before a comma moves after it.
export const cleanText = (text: string | null) =>
	text === null
		? null
		: textOrNull(
				text
					.replace(DOUBLED_QUOTE, '"')
					.replace(WHITESPACE_RUN, ' ')
					.replace(SPACE_BEFORE_COMMA, ', '),
			)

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
