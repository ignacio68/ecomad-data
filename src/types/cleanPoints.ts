import type { Position } from '../../contracts/types/place'
import type { PointPlaceFields } from './places'

type CleanPointKind = 'fixed' | 'mobile' | 'mobile_24h' | 'proximity'

export interface CleanPointFields
	extends Omit<PointPlaceFields, 'category' | 'attributes'> {
	kind: CleanPointKind
	rowPositions: Position[]
	openingHours: string | null
	scheduleText: string | null
	// Why openingHours is null, for the run summary.
	missingHoursReason: string
}
