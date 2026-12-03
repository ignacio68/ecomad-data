import type { Position } from '../contracts/types/place'
import { type Place, placeToRow } from '../contracts/validators/placeValidators'
import { EARTH_RADIUS_M, MAX_CATEGORY_DROP_RATIO } from './constants/quality'
import { firstBy, groupBy } from './grouping'
import type {
	CategoryOptions,
	CategoryQuality,
	DropCheck,
} from './types/quality'

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

// Haversine distance on a sphere.
const distanceM = ([lng1, lat1]: Position, [lng2, lat2]: Position) => {
	const dLat = toRadians(lat2 - lat1)
	const dLng = toRadians(lng2 - lng1)
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRadians(lat1)) *
			Math.cos(toRadians(lat2)) *
			Math.sin(dLng / 2) ** 2
	return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

export const maxDistanceM = (positions: readonly Position[]) => {
	let max = 0
	for (let i = 0; i < positions.length; i++) {
		for (let j = i + 1; j < positions.length; j++) {
			max = Math.max(max, distanceM(positions[i], positions[j]))
		}
	}
	return max
}

// Code unit order, so the result never depends on the locale.
const byId = (a: Place, b: Place) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

const repeatedIds = (places: readonly Place[]) =>
	[...groupBy(places, ({ id }) => id)]
		.filter(([, group]) => group.length > 1)
		.map(([id]) => id)
		.sort()

const positionKey = (place: Place) => {
	const { lng, lat, geometry } = placeToRow(place)
	return JSON.stringify([lng, lat, geometry])
}

// Same coordinates and address: one place is kept, the one with the
// smallest id.
const withoutExactDuplicates = (places: readonly Place[]) =>
	[
		...groupBy(places, place =>
			JSON.stringify([positionKey(place), place.properties.address]),
		).values(),
	].map(group => firstBy(group, ({ id }) => [id]))

const sameCoordinateWarnings = (places: readonly Place[]) =>
	[...groupBy(places, positionKey).values()]
		.filter(group => group.length > 1)
		.map(
			group =>
				`${group
					.map(({ id }) => id)
					.sort()
					.join(', ')}: same coordinates`,
		)
		.sort()

const dropCheck = (
	count: number,
	referenceCount: number | null,
	accepted: boolean,
): DropCheck => {
	if (referenceCount === null) return 'none'
	if (count >= referenceCount * (1 - MAX_CATEGORY_DROP_RATIO)) return 'ok'
	return accepted ? 'accepted' : 'failed'
}

const dropPercent = (count: number, referenceCount: number) =>
	(((referenceCount - count) / referenceCount) * 100).toFixed(1)

const checkCategory = (
	category: string,
	places: readonly Place[],
	{ referenceCounts, acceptDrop }: CategoryOptions,
): CategoryQuality => {
	const referenceCount = referenceCounts.get(category) ?? null
	const repeated = repeatedIds(places)
	const kept = withoutExactDuplicates(places).sort(byId)
	const drop = dropCheck(kept.length, referenceCount, acceptDrop.has(category))
	const errors = [
		...(repeated.length > 0
			? [`${repeated.length} repeated ids (first: ${repeated[0]})`]
			: []),
		...(drop === 'failed' && referenceCount !== null
			? [
					`${kept.length} places against ${referenceCount} in the reference, a drop of ${dropPercent(kept.length, referenceCount)} % (more than ${MAX_CATEGORY_DROP_RATIO * 100} %)`,
				]
			: []),
	]
	return {
		category,
		count: kept.length,
		referenceCount,
		dropCheck: drop,
		duplicates: places.length - kept.length,
		warnings: sameCoordinateWarnings(kept),
		error: errors.length > 0 ? errors.join('; ') : null,
		places: kept,
	}
}

// Every category with places or in the reference, in code unit order.
export const checkCategories = (
	places: readonly Place[],
	options: CategoryOptions,
): CategoryQuality[] => {
	const byCategory = groupBy(places, place => place.properties.category)
	const categories = [
		...new Set([...byCategory.keys(), ...options.referenceCounts.keys()]),
	].sort()
	return categories.map(category =>
		checkCategory(category, byCategory.get(category) ?? [], options),
	)
}
