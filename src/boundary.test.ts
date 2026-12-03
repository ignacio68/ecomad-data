import { describe, expect, it } from 'bun:test'
import type { Position } from '../contracts/types/place'
import { boundaryRings, isInsideMadrid, isInsidePolygon } from './boundary'

const SQUARE: Position[] = [
	[0, 0],
	[4, 0],
	[4, 4],
	[0, 4],
	[0, 0],
]
const HOLE: Position[] = [
	[1, 1],
	[1, 3],
	[3, 3],
	[3, 1],
	[1, 1],
]

describe('isInsidePolygon', () => {
	it.each([
		['inside', [2, 0.5], true],
		['outside', [5, 2], false],
		['outside, level with a vertex', [-1, 4], false],
		['on an edge', [4, 2], true],
		['on a vertex', [0, 0], true],
		['in the hole', [2, 2], false],
		['on the edge of the hole', [1, 2], true],
	] as const)('tells a point %s', (_, point, expected) => {
		expect(isInsidePolygon([...point], [SQUARE, HOLE])).toBe(expected)
	})

	it('takes the whole square without the hole', () => {
		expect(isInsidePolygon([2, 2], [SQUARE])).toBe(true)
	})
})

describe('isInsideMadrid', () => {
	it.each([
		['Puerta del Sol', [-3.7038, 40.4168], true],
		['El Pardo, in the north of the municipality', [-3.7636, 40.5197], true],
		['Pozuelo de Alarcón, inside the bounding box', [-3.8136, 40.4351], false],
		['Alcorcón, inside the bounding box', [-3.8242, 40.3458], false],
		['a vertex of the boundary', [-3.644479259592966, 40.63809043318903], true],
	] as const)('tells %s', (_, point, expected) => {
		expect(isInsideMadrid([...point])).toBe(expected)
	})
})

describe('boundaryRings', () => {
	const feature = (ring: Position[]) => ({
		type: 'Feature',
		geometry: { type: 'Polygon', coordinates: [ring] },
	})

	it('reads the rings of a polygon', () => {
		expect(boundaryRings(feature(SQUARE))).toEqual([SQUARE])
	})

	it('rejects a ring that is not closed', () => {
		expect(() =>
			boundaryRings(feature(SQUARE.slice(0, -1).concat([[0, 1]]))),
		).toThrow('Ring is not closed')
	})
})
