import type { Place } from '../../contracts/validators/placeValidators'

// 'none': no reference for the category, so nothing to compare (first
// publication).
export type DropCheck = 'none' | 'ok' | 'accepted' | 'failed'

export interface CategoryOptions {
	// Places of each category in the reference manifest.
	referenceCounts: ReadonlyMap<string, number>
	// Categories whose drop beyond the limit is accepted on purpose.
	acceptDrop: ReadonlySet<string>
}

export interface CategoryReport {
	category: string
	count: number
	referenceCount: number | null
	dropCheck: DropCheck
	// Exact duplicates left out: not an error, only reported.
	duplicates: number
	// One line per group of places at the same coordinates.
	warnings: string[]
	error: string | null
}

export interface CategoryQuality extends CategoryReport {
	places: Place[]
}
