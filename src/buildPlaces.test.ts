import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { buildPlaces } from './buildPlaces'
import { SourceError } from './errors'
import { defineSource } from './sources/defineSource'

const MADRID: [number, number] = [-3.7038, 40.4168]
const OUTSIDE_MADRID: [number, number] = [2.1734, 41.3851]

// Each valid row is one place; a row with outside: true maps to an invalid one.
const source = defineSource({
	id: 'test',
	datasetId: 'test-dataset',
	resourceId: 'test-resource',
	format: 'csv',
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: {},
	rowSchema: z.object({
		code: z.string().min(1),
		outside: z.boolean(),
		warning: z.string().optional(),
	}),
	mapRows: rows =>
		rows.map(({ code, outside, warning }) => ({
			rowCount: 1,
			warning,
			place: {
				type: 'Feature',
				id: `test:${code}`,
				geometry: {
					type: 'Point',
					coordinates: outside ? OUTSIDE_MADRID : MADRID,
				},
				properties: {
					layer: 'recycling',
					category: 'glass',
					name: null,
					address: null,
					districtCode: null,
					neighborhoodCode: null,
					source: 'test',
					attributes: { units: 1 },
				},
			},
		})),
})

const validRecords = (count: number) =>
	Array.from({ length: count }, (_, index) => ({
		code: `c${index}`,
		outside: false,
	}))

describe('buildPlaces', () => {
	it('validates every place against the place contract', () => {
		const result = buildPlaces(source, validRecords(3))
		expect(result.places.map(({ id }) => id)).toEqual([
			'test:c0',
			'test:c1',
			'test:c2',
		])
		expect(result.discardedRows).toBe(0)
	})

	it('discards and counts invalid rows and invalid places', () => {
		const records = [
			...validRecords(98),
			{ code: '', outside: false },
			{ code: 'far', outside: true },
		]
		const result = buildPlaces(source, records)
		expect(result).toMatchObject({
			rowsRead: 100,
			invalidRows: 1,
			invalidPlaceRows: 1,
			discardedRows: 2,
		})
		expect(result.places).toHaveLength(98)
	})

	it('lists the warnings of the valid places', () => {
		const result = buildPlaces(source, [
			{ code: 'a', outside: false, warning: 'Opening hours unknown' },
			{ code: 'b', outside: false },
			...validRecords(98),
			{ code: 'far', outside: true, warning: 'Opening hours unknown' },
		])
		expect(result.warnings).toEqual(['test:a: Opening hours unknown'])
	})

	it('fails the source when more than 2 % of the rows are discarded', () => {
		const records = [...validRecords(97), ...validRecords(3).map(() => ({}))]
		expect(() => buildPlaces(source, records)).toThrow(SourceError)
	})

	it('fails a source with no rows', () => {
		expect(() => buildPlaces(source, [])).toThrow(SourceError)
	})
})
