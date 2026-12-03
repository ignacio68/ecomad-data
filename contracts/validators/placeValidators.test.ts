import { describe, expect, it } from 'bun:test'
import {
	type Place,
	type PlaceRow,
	placeRowSchema,
	placeSchema,
	placeToRow,
	rowToPlace,
} from './placeValidators'

const SOL: [number, number] = [-3.7038, 40.4168]
const RETIRO: [number, number] = [-3.6823, 40.4153]
const PRADO: [number, number] = [-3.6921, 40.4138]

const SQUARE: [number, number][] = [
	[-3.71, 40.41],
	[-3.7, 40.41],
	[-3.7, 40.42],
	[-3.71, 40.42],
	[-3.71, 40.41],
]

const validPlace = (): Place => ({
	type: 'Feature',
	id: '300276:CS_000123:glass',
	geometry: { type: 'Point', coordinates: SOL },
	properties: {
		layer: 'recycling',
		category: 'glass',
		name: null,
		address: 'CALLE MAYOR, 1',
		districtCode: '01',
		neighborhoodCode: '011',
		source: '300276',
		attributes: { units: 2, loadType: 'Carga Lateral', accessible: true },
	},
})

const withProperties = (properties: Partial<Place['properties']>) => {
	const place = validPlace()
	return { ...place, properties: { ...place.properties, ...properties } }
}

const withGeometry = (geometry: unknown) => ({ ...validPlace(), geometry })

const validRow = (): PlaceRow => placeToRow(validPlace())

// Longest JSON numbers inside the Madrid bounds.
const FAR_CORNER: [number, number] = [-3.9499999999999997, 40.699999999999996]
const MAX_POSITIONS = 4000

const repeat = <T>(count: number, item: T): T[] =>
	Array.from({ length: count }, () => item)

const line = (count: number) => repeat(count, SOL)
const ring = (count: number) => [...repeat(count - 1, SOL), SOL]

describe('placeSchema', () => {
	it('accepts a valid place', () => {
		expect(placeSchema.parse(validPlace())).toEqual(validPlace())
	})

	it('accepts unknown fields, layers and categories', () => {
		const place = {
			...withProperties({ layer: 'bike_sharing', category: 'station' }),
			bbox: [0, 0, 0, 0],
		}
		expect(placeSchema.safeParse(place).success).toBe(true)
	})

	it.each([
		['an id without a source', { id: 'CS_000123' }],
		['an id with spaces', { id: '300276:CS 000123' }],
		['an id longer than the limit', { id: `300276:${'a'.repeat(200)}` }],
		['an id from another source', { id: '204410:CS_000123:glass' }],
		['a type other than Feature', { type: 'FeatureCollection' }],
	])('rejects %s', (_, change) => {
		expect(placeSchema.safeParse({ ...validPlace(), ...change }).success).toBe(
			false,
		)
	})

	it.each([
		['lng west of Madrid', { type: 'Point', coordinates: [-3.96, 40.4] }],
		['lng east of Madrid', { type: 'Point', coordinates: [-3.44, 40.4] }],
		['lat south of Madrid', { type: 'Point', coordinates: [-3.7, 40.24] }],
		['lat north of Madrid', { type: 'Point', coordinates: [-3.7, 40.71] }],
		['[lat, lng] order', { type: 'Point', coordinates: [40.4168, -3.7038] }],
		[
			'a non-finite coordinate',
			{ type: 'Point', coordinates: [Number.NaN, 40.4] },
		],
		['an unsupported type', { type: 'GeometryCollection', geometries: [] }],
		['a one-position line', { type: 'LineString', coordinates: [SOL] }],
		['an open ring', { type: 'Polygon', coordinates: [SQUARE.slice(0, 4)] }],
		['an empty multipoint', { type: 'MultiPoint', coordinates: [] }],
		['an empty ring', { type: 'Polygon', coordinates: [[]] }],
		['a three-position ring', { type: 'Polygon', coordinates: [ring(3)] }],
		[
			'a line over the position limit',
			{ type: 'LineString', coordinates: line(MAX_POSITIONS + 1) },
		],
		[
			'parts within limits but too many positions in total',
			{ type: 'MultiLineString', coordinates: repeat(3, line(1500)) },
		],
		[
			'too many lines',
			{ type: 'MultiLineString', coordinates: repeat(101, line(2)) },
		],
		[
			'too many polygons',
			{ type: 'MultiPolygon', coordinates: repeat(101, [ring(4)]) },
		],
		[
			'a shape with a position outside Madrid',
			{ type: 'LineString', coordinates: [SOL, [-4.1, 40.4]] },
		],
	])('rejects a geometry with %s', (_, geometry) => {
		expect(placeSchema.safeParse(withGeometry(geometry)).success).toBe(false)
	})

	it.each([
		['an uppercase layer', { layer: 'Recycling' }],
		['a layer with spaces', { layer: 'recycling points' }],
		['a category with a hyphen', { category: 'clean-point' }],
		['a long category', { category: 'a'.repeat(33) }],
		['a long name', { name: 'a'.repeat(201) }],
		['an empty name', { name: '' }],
		['a long address', { address: 'a'.repeat(301) }],
		['an empty address', { address: '' }],
		['a long district code', { districtCode: '0'.repeat(17) }],
		['a long neighborhood code', { neighborhoodCode: '0'.repeat(17) }],
		['a source with a colon', { source: '300276:x' }],
	])('rejects %s', (_, properties) => {
		expect(placeSchema.safeParse(withProperties(properties)).success).toBe(
			false,
		)
	})

	it.each([
		['a nested object', { opening: { monday: '9-14' } }],
		['an array', { days: ['monday'] }],
		['null', { notes: null }],
		['a long text', { notes: 'a'.repeat(501) }],
		['a key with spaces', { 'load type': 'Lateral' }],
		['a long key', { ['a'.repeat(65)]: 1 }],
		[
			'too many entries',
			Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`a${i}`, i])),
		],
	])('rejects attributes with %s', (_, attributes) => {
		expect(
			placeSchema.safeParse(withProperties({ attributes } as never)).success,
		).toBe(false)
	})

	it('rejects a source longer than the limit', () => {
		const source = 'a'.repeat(65)
		const place = { ...withProperties({ source }), id: `${source}:1` }
		expect(placeSchema.safeParse(place).success).toBe(false)
	})
})

describe('placeRowSchema', () => {
	it('accepts the row of a valid place', () => {
		expect(placeRowSchema.parse(validRow())).toEqual(validRow())
	})

	it.each([
		['an id without a source', { id: 'CS_000123' }],
		['a lng outside Madrid', { lng: -4 }],
		['a lat outside Madrid', { lat: 41 }],
		['an invalid category', { category: 'Glass' }],
		['a long name', { name: 'a'.repeat(201) }],
		['a long address', { address: 'a'.repeat(301) }],
		['geometry that is not JSON', { geometry: '{' }],
		[
			'a point in the geometry column',
			{ geometry: JSON.stringify({ type: 'Point', coordinates: SOL }) },
		],
		['attributes that are not JSON', { attributes: 'units=2' }],
		['attributes with a nested object', { attributes: '{"a":{"b":1}}' }],
		['attributes as an array', { attributes: '[1]' }],
		['an id with a long source', { id: `${'a'.repeat(65)}:1` }],
		[
			'an empty ring in the geometry column',
			{ geometry: '{"type":"Polygon","coordinates":[[]]}' },
		],
		[
			'geometry JSON over the length limit',
			{
				geometry: JSON.stringify({
					type: 'LineString',
					coordinates: line(2),
				}).padEnd(200_001, ' '),
			},
		],
		[
			'attributes JSON over the length limit',
			{ attributes: '{}'.padEnd(98_305, ' ') },
		],
	])('rejects %s', (_, change) => {
		expect(placeRowSchema.safeParse({ ...validRow(), ...change }).success).toBe(
			false,
		)
	})
})

describe('placeToRow and rowToPlace', () => {
	it.each([
		['Point', { type: 'Point', coordinates: SOL }],
		['MultiPoint', { type: 'MultiPoint', coordinates: [SOL, RETIRO] }],
		['LineString', { type: 'LineString', coordinates: [SOL, PRADO, RETIRO] }],
		[
			'MultiLineString',
			{
				type: 'MultiLineString',
				coordinates: [
					[SOL, PRADO],
					[PRADO, RETIRO],
				],
			},
		],
		['Polygon', { type: 'Polygon', coordinates: [SQUARE] }],
		[
			'MultiPolygon',
			{
				type: 'MultiPolygon',
				coordinates: [
					[SQUARE],
					[SQUARE.map(([lng, lat]) => [lng + 0.05, lat])],
				],
			},
		],
	])('round-trips a %s place through a valid row', (_, geometry) => {
		const place = placeSchema.parse(withGeometry(geometry))
		const row = placeRowSchema.parse(placeToRow(place))

		expect(rowToPlace(row)).toEqual(place)
	})

	it('stores a point only in lng and lat', () => {
		expect(placeToRow(validPlace())).toMatchObject({
			lng: SOL[0],
			lat: SOL[1],
			geometry: null,
		})
	})

	it('indexes a shape by the centre of its bounding box', () => {
		const row = placeToRow(
			placeSchema.parse(
				withGeometry({ type: 'Polygon', coordinates: [SQUARE] }),
			),
		)

		expect(row.lng).toBeCloseTo(-3.705)
		expect(row.lat).toBeCloseTo(40.415)
		expect(row.geometry).not.toBeNull()
	})

	it('maps the properties to snake_case columns and back', () => {
		expect(validRow()).toEqual({
			id: '300276:CS_000123:glass',
			layer: 'recycling',
			category: 'glass',
			lng: SOL[0],
			lat: SOL[1],
			geometry: null,
			name: null,
			address: 'CALLE MAYOR, 1',
			district_code: '01',
			neighborhood_code: '011',
			attributes: '{"units":2,"loadType":"Carga Lateral","accessible":true}',
		})
		expect(rowToPlace(validRow()).properties.source).toBe('300276')
	})
})

describe('limits of a place and its row', () => {
	it.each([
		[
			'MultiPoint',
			{ type: 'MultiPoint', coordinates: repeat(MAX_POSITIONS, FAR_CORNER) },
		],
		[
			'MultiPolygon',
			{
				type: 'MultiPolygon',
				coordinates: repeat(100, repeat(10, repeat(4, FAR_CORNER))),
			},
		],
	])('turns a %s at the position limit into a valid row', (_, geometry) => {
		const place = placeSchema.parse(withGeometry(geometry))
		const row = placeRowSchema.parse(placeToRow(place))

		expect(placeSchema.parse(rowToPlace(row))).toEqual(place)
	})

	it('turns the largest attributes into a valid row', () => {
		const attributes = Object.fromEntries(
			Array.from({ length: 32 }, (_, i) => [
				`k${String(i).padStart(63, '0')}`,
				'\u0000'.repeat(500),
			]),
		)
		const place = placeSchema.parse(withProperties({ attributes }))
		const row = placeRowSchema.parse(placeToRow(place))

		expect(placeSchema.parse(rowToPlace(row))).toEqual(place)
	})

	it('turns a row with the longest source into a valid place', () => {
		const row = placeRowSchema.parse({
			...validRow(),
			id: `${'a'.repeat(64)}:1`,
		})

		expect(placeSchema.safeParse(rowToPlace(row)).success).toBe(true)
	})
})
