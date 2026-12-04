import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { buildPlaces } from './buildPlaces'
import { SourceError } from './errors'
import { defineSource } from './sources/defineSource'

const MADRID: [number, number] = [-3.7038, 40.4168]
const OUTSIDE_MADRID: [number, number] = [2.1734, 41.3851]
// Pozuelo de Alarcón: a valid place for the contract, outside the municipality.
const POZUELO: [number, number] = [-3.8136, 40.4351]
// About 170 m north of MADRID.
const NEAR_MADRID: [number, number] = [-3.7038, 40.4183]

const positionOf = (outside: boolean, beyond?: boolean) =>
	outside ? OUTSIDE_MADRID : beyond ? POZUELO : MADRID

// Each valid row is one place; a row with outside: true maps to an invalid
// one, and with beyond: true to a valid one outside the municipality.
const source = defineSource({
	id: 'test',
	datasetId: 'test-dataset',
	resourceId: 'test-resource',
	format: 'csv',
	categories: ['glass'],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: {},
	rowSchema: z.object({
		code: z.string().min(1),
		outside: z.boolean(),
		warning: z.string().optional(),
		beyond: z.boolean().optional(),
		spread: z.boolean().optional(),
		name: z.string().optional(),
		address: z.string().optional(),
	}),
	mapRows: rows =>
		rows.map(({ code, outside, warning, beyond, spread, name, address }) => ({
			rowPositions: [
				positionOf(outside, beyond),
				...(spread ? [NEAR_MADRID] : []),
			],
			warning,
			place: {
				type: 'Feature',
				id: `test:${code}`,
				geometry: {
					type: 'Point',
					coordinates: positionOf(outside, beyond),
				},
				properties: {
					layer: 'recycling',
					category: 'glass',
					name: name ?? null,
					address: address ?? null,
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

	it('cleans the name and the address', () => {
		const [place] = buildPlaces(source, [
			{
				code: 'a',
				outside: false,
				name: 'Centro\u00a0 Norte',
				address: 'CALLE MARIO MORENO ""CANTINFLAS"", 37',
			},
		]).places
		expect(place.properties).toMatchObject({
			name: 'Centro Norte',
			address: 'CALLE MARIO MORENO "CANTINFLAS", 37',
		})
	})

	it('discards the places outside Madrid and counts their rows', () => {
		const result = buildPlaces(source, [
			...validRecords(98),
			{ code: 'pozuelo', outside: false, beyond: true },
		])
		expect(result).toMatchObject({
			invalidPlaceRows: 0,
			outsideRows: 1,
			discardedRows: 1,
		})
		expect(result.places.map(({ id }) => id)).not.toContain('test:pozuelo')
	})

	it('fails the source when the places outside Madrid pass 2 % of the rows', () => {
		const records = [
			...validRecords(97),
			...['p1', 'p2', 'p3'].map(code => ({
				code,
				outside: false,
				beyond: true,
			})),
		]
		expect(() => buildPlaces(source, records)).toThrow(
			'3 of 100 rows discarded, more than 2 % (0 invalid rows, 0 in invalid places, 3 outside Madrid)',
		)
	})

	it('warns about rows of one place more than 100 m apart', () => {
		const result = buildPlaces(source, [
			{ code: 'a', outside: false, spread: true },
			{ code: 'b', outside: false },
		])
		expect(result.warnings).toEqual(['test:a: 2 rows up to 167 m apart'])
	})

	it('fails the source when more than 2 % of the rows are discarded', () => {
		const records = [...validRecords(97), ...validRecords(3).map(() => ({}))]
		expect(() => buildPlaces(source, records)).toThrow(SourceError)
	})

	it('fails the source when a place has a category it does not declare', () => {
		expect(() =>
			buildPlaces({ ...source, categories: ['paper'] }, validRecords(1)),
		).toThrow(new SourceError('Category glass is not declared by the source'))
	})

	it('fails a source with no rows', () => {
		expect(() => buildPlaces(source, [])).toThrow(SourceError)
	})
})
