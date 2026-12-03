import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { Position } from '../contracts/types/place'
import { MADRID_BOUNDARY_PATH } from './constants/boundary'

const positionSchema = z.tuple([z.number(), z.number()])

const ringSchema = z
	.array(positionSchema)
	.min(4)
	.refine(
		ring => {
			const [firstLng, firstLat] = ring[0]
			const [lastLng, lastLat] = ring[ring.length - 1]
			return firstLng === lastLng && firstLat === lastLat
		},
		{ message: 'Ring is not closed' },
	)

const boundarySchema = z.object({
	type: z.literal('Feature'),
	geometry: z.object({
		type: z.literal('Polygon'),
		coordinates: z.array(ringSchema).min(1),
	}),
})

export const boundaryRings = (input: unknown) =>
	boundarySchema.parse(input).geometry.coordinates

type Ring = readonly Position[]

// A point on the segment from a to b. In floating point, a point within a
// rounding error of an edge may be taken as on it or not; the even-odd count
// still places it on one side.
const isOnSegment = (
	[x, y]: Position,
	[ax, ay]: Position,
	[bx, by]: Position,
) =>
	(bx - ax) * (y - ay) === (by - ay) * (x - ax) &&
	Math.min(ax, bx) <= x &&
	x <= Math.max(ax, bx) &&
	Math.min(ay, by) <= y &&
	y <= Math.max(ay, by)

// Even-odd rule over every ring, so holes are outside. A point on an edge
// is inside.
export const isInsidePolygon = (point: Position, rings: readonly Ring[]) => {
	const [x, y] = point
	let inside = false
	for (const ring of rings) {
		for (let index = 1; index < ring.length; index++) {
			const a = ring[index - 1]
			const b = ring[index]
			if (isOnSegment(point, a, b)) return true
			if (a[1] > y !== b[1] > y) {
				const crossingX = a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])
				if (x < crossingX) inside = !inside
			}
		}
	}
	return inside
}

const MADRID_RINGS = boundaryRings(
	JSON.parse(
		readFileSync(join(import.meta.dir, '..', MADRID_BOUNDARY_PATH), 'utf-8'),
	),
)

export const isInsideMadrid = (point: Position) =>
	isInsidePolygon(point, MADRID_RINGS)
