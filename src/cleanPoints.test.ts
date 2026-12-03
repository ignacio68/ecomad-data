import { describe, expect, it } from 'bun:test'
import type { Position } from '../contracts/types/place'
import { cleanPoint } from './cleanPoints'

const fields = {
	id: 'test:a:clean_point',
	source: 'test',
	lng: -3.7,
	lat: 40.4,
	name: null,
	address: 'CALLE MAYOR, 1',
	districtCode: '01',
	neighborhoodCode: null,
	kind: 'mobile',
	missingHoursReason: 'no openingHours: test',
} as const
const ROW_POSITIONS: Position[] = [
	[-3.7, 40.4],
	[-3.7001, 40.4001],
]

describe('cleanPoint', () => {
	it('builds a clean point of the recycling layer with its kind and hours', () => {
		const mapped = cleanPoint({
			...fields,
			rowPositions: ROW_POSITIONS,
			openingHours: 'Mo 07:45-09:45',
			scheduleText: 'Lunes',
		})
		expect(mapped).toEqual({
			rowPositions: ROW_POSITIONS,
			place: {
				type: 'Feature',
				id: 'test:a:clean_point',
				geometry: { type: 'Point', coordinates: [-3.7, 40.4] },
				properties: {
					layer: 'recycling',
					category: 'clean_point',
					name: null,
					address: 'CALLE MAYOR, 1',
					districtCode: '01',
					neighborhoodCode: null,
					source: 'test',
					attributes: {
						kind: 'mobile',
						openingHours: 'Mo 07:45-09:45',
						scheduleText: 'Lunes',
					},
				},
			},
		})
	})

	it('leaves out missing hours and text and warns about the hours', () => {
		const mapped = cleanPoint({
			...fields,
			rowPositions: ROW_POSITIONS,
			openingHours: null,
			scheduleText: null,
		})
		expect(mapped.place.properties.attributes).toEqual({ kind: 'mobile' })
		expect(mapped.warning).toBe('no openingHours: test')
	})
})
