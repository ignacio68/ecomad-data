import { CLEAN_POINT_CATEGORY } from './constants/cleanPoints'
import { recyclingPoint } from './places'
import type { CleanPointFields } from './types/cleanPoints'
import type { MappedPlace } from './types/source'

// An attribute that would be null is left out: attribute values are text,
// numbers or booleans.
export const cleanPoint = ({
	kind,
	rowPositions,
	openingHours,
	scheduleText,
	missingHoursReason,
	...fields
}: CleanPointFields): MappedPlace => ({
	rowPositions,
	place: recyclingPoint({
		...fields,
		category: CLEAN_POINT_CATEGORY,
		attributes: {
			kind,
			...(openingHours === null ? {} : { openingHours }),
			...(scheduleText === null ? {} : { scheduleText }),
		},
	}),
	...(openingHours === null ? { warning: missingHoursReason } : {}),
})
