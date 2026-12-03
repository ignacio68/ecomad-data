import { z } from 'zod'

// Municipality of Madrid with a margin; data quality checks the real polygon.
const MADRID_BOUNDS = { west: -3.95, south: 40.25, east: -3.45, north: 40.7 }

const SOURCE_MAX_LENGTH = 64

const SOURCE_PATTERN = /^[a-z0-9][a-z0-9_-]*$/
const PLACE_ID_PATTERN = new RegExp(
	`^[a-z0-9][a-z0-9_-]{0,${SOURCE_MAX_LENGTH - 1}}:[A-Za-z0-9_.:-]+$`,
)
const CATEGORY_PATTERN = /^[a-z][a-z0-9_]*$/
const ATTRIBUTE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/

const PLACE_ID_MAX_LENGTH = 160
const CATEGORY_MAX_LENGTH = 32
const NAME_MAX_LENGTH = 200
const ADDRESS_MAX_LENGTH = 300
const AREA_CODE_MAX_LENGTH = 16
const ATTRIBUTES_MAX_ENTRIES = 32
const ATTRIBUTE_KEY_MAX_LENGTH = 64
const ATTRIBUTE_TEXT_MAX_LENGTH = 500
const GEOMETRY_POSITIONS_MAX_COUNT = 4000
const PARTS_MAX_COUNT = 100
const LINE_MIN_POSITIONS = 2
const RING_MIN_POSITIONS = 4

// The row limits fit any valid place. A position inside Madrid takes at most
// 41 JSON characters, and every line or ring has 2 or more positions, so 50
// per position covers the brackets. JSON.stringify writes a UTF-16 unit as
// 6 characters at most (\u0000), and a key needs no escaping.
const JSON_CHARACTERS_PER_POSITION = 50
const JSON_ESCAPE_MAX_FACTOR = 6
const JSON_ATTRIBUTE_ENTRY_OVERHEAD = 8
const GEOMETRY_JSON_MAX_LENGTH =
	GEOMETRY_POSITIONS_MAX_COUNT * JSON_CHARACTERS_PER_POSITION
const ATTRIBUTES_JSON_MAX_LENGTH =
	ATTRIBUTES_MAX_ENTRIES *
	(ATTRIBUTE_KEY_MAX_LENGTH +
		ATTRIBUTE_TEXT_MAX_LENGTH * JSON_ESCAPE_MAX_FACTOR +
		JSON_ATTRIBUTE_ENTRY_OVERHEAD)

type Position = [number, number]
type GeometryShape =
	| { type: 'Point'; coordinates: Position }
	| { type: 'MultiPoint' | 'LineString'; coordinates: Position[] }
	| { type: 'MultiLineString' | 'Polygon'; coordinates: Position[][] }
	| { type: 'MultiPolygon'; coordinates: Position[][][] }

const positionsOf = (geometry: GeometryShape): Position[] => {
	switch (geometry.type) {
		case 'Point':
			return [geometry.coordinates]
		case 'MultiPoint':
		case 'LineString':
			return geometry.coordinates
		case 'MultiLineString':
		case 'Polygon':
			return geometry.coordinates.flat()
		case 'MultiPolygon':
			return geometry.coordinates.flat(2)
	}
}

const hasAllowedPositionCount = (geometry: GeometryShape) =>
	positionsOf(geometry).length <= GEOMETRY_POSITIONS_MAX_COUNT

const positionCountMessage = {
	message: `At most ${GEOMETRY_POSITIONS_MAX_COUNT} positions per geometry`,
}

const lngSchema = z.number().min(MADRID_BOUNDS.west).max(MADRID_BOUNDS.east)
const latSchema = z.number().min(MADRID_BOUNDS.south).max(MADRID_BOUNDS.north)
const positionSchema = z.tuple([lngSchema, latSchema])

const lineSchema = z
	.array(positionSchema)
	.min(LINE_MIN_POSITIONS)
	.max(GEOMETRY_POSITIONS_MAX_COUNT)

// Zod runs the refinement even when .min() fails, so the ring can be empty.
const isClosed = (ring: Position[]) => {
	const first = ring.at(0)
	const last = ring.at(-1)
	return first !== undefined && last !== undefined
		? first[0] === last[0] && first[1] === last[1]
		: false
}

const ringSchema = z
	.array(positionSchema)
	.min(RING_MIN_POSITIONS)
	.max(GEOMETRY_POSITIONS_MAX_COUNT)
	.refine(isClosed, { message: 'Polygon ring must be closed' })

const polygonSchema = z.array(ringSchema).min(1).max(PARTS_MAX_COUNT)

const pointGeometrySchema = z.object({
	type: z.literal('Point'),
	coordinates: positionSchema,
})

const shapeGeometrySchemas = [
	z.object({
		type: z.literal('MultiPoint'),
		coordinates: z
			.array(positionSchema)
			.min(1)
			.max(GEOMETRY_POSITIONS_MAX_COUNT),
	}),
	z.object({ type: z.literal('LineString'), coordinates: lineSchema }),
	z.object({
		type: z.literal('MultiLineString'),
		coordinates: z.array(lineSchema).min(1).max(PARTS_MAX_COUNT),
	}),
	z.object({ type: z.literal('Polygon'), coordinates: polygonSchema }),
	z.object({
		type: z.literal('MultiPolygon'),
		coordinates: z.array(polygonSchema).min(1).max(PARTS_MAX_COUNT),
	}),
] as const

const geometrySchema = z
	.discriminatedUnion('type', [pointGeometrySchema, ...shapeGeometrySchemas])
	.refine(hasAllowedPositionCount, positionCountMessage)

// A point is stored only in lng and lat, so the geometry column never holds one.
const shapeGeometrySchema = z
	.discriminatedUnion('type', shapeGeometrySchemas)
	.refine(hasAllowedPositionCount, positionCountMessage)

const placeIdSchema = z
	.string()
	.max(PLACE_ID_MAX_LENGTH)
	.regex(PLACE_ID_PATTERN)
const categorySchema = z
	.string()
	.max(CATEGORY_MAX_LENGTH)
	.regex(CATEGORY_PATTERN)
const nameSchema = z.string().min(1).max(NAME_MAX_LENGTH).nullable()
const addressSchema = z.string().min(1).max(ADDRESS_MAX_LENGTH).nullable()
const areaCodeSchema = z.string().min(1).max(AREA_CODE_MAX_LENGTH).nullable()

const attributeValueSchema = z.union([
	z.string().max(ATTRIBUTE_TEXT_MAX_LENGTH),
	z.number(),
	z.boolean(),
])

const attributesSchema = z
	.record(
		z.string().max(ATTRIBUTE_KEY_MAX_LENGTH).regex(ATTRIBUTE_KEY_PATTERN),
		attributeValueSchema,
	)
	.refine(
		attributes => Object.keys(attributes).length <= ATTRIBUTES_MAX_ENTRIES,
		{ message: `At most ${ATTRIBUTES_MAX_ENTRIES} attributes` },
	)

const sourceOf = (id: string) => id.slice(0, id.indexOf(':'))

export const placeSchema = z
	.object({
		type: z.literal('Feature'),
		id: placeIdSchema,
		geometry: geometrySchema,
		properties: z.object({
			layer: categorySchema,
			category: categorySchema,
			name: nameSchema,
			address: addressSchema,
			districtCode: areaCodeSchema,
			neighborhoodCode: areaCodeSchema,
			source: z.string().max(SOURCE_MAX_LENGTH).regex(SOURCE_PATTERN),
			attributes: attributesSchema,
		}),
	})
	.refine(place => sourceOf(place.id) === place.properties.source, {
		message: 'Place id must start with its source',
		path: ['id'],
	})

export type Place = z.infer<typeof placeSchema>

const parseJson = (text: string): unknown => {
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

const jsonTextSchema = (schema: z.ZodType, maxLength: number) =>
	z
		.string()
		.max(maxLength)
		.refine(text => schema.safeParse(parseJson(text)).success, {
			message: 'Invalid JSON content',
		})

export const placeRowSchema = z.object({
	id: placeIdSchema,
	layer: categorySchema,
	category: categorySchema,
	lng: lngSchema,
	lat: latSchema,
	geometry: jsonTextSchema(
		shapeGeometrySchema,
		GEOMETRY_JSON_MAX_LENGTH,
	).nullable(),
	name: nameSchema,
	address: addressSchema,
	district_code: areaCodeSchema,
	neighborhood_code: areaCodeSchema,
	attributes: jsonTextSchema(attributesSchema, ATTRIBUTES_JSON_MAX_LENGTH),
})

export type PlaceRow = z.infer<typeof placeRowSchema>

// Shapes are indexed by the centre of their bounding box.
const anchorOf = (geometry: GeometryShape): Position => {
	const [first, ...rest] = positionsOf(geometry)
	let [west, south] = first
	let [east, north] = first
	for (const [lng, lat] of rest) {
		west = Math.min(west, lng)
		east = Math.max(east, lng)
		south = Math.min(south, lat)
		north = Math.max(north, lat)
	}
	return [(west + east) / 2, (south + north) / 2]
}

export const placeToRow = ({ id, geometry, properties }: Place): PlaceRow => {
	const [lng, lat] = anchorOf(geometry)
	return {
		id,
		layer: properties.layer,
		category: properties.category,
		lng,
		lat,
		geometry: geometry.type === 'Point' ? null : JSON.stringify(geometry),
		name: properties.name,
		address: properties.address,
		district_code: properties.districtCode,
		neighborhood_code: properties.neighborhoodCode,
		attributes: JSON.stringify(properties.attributes),
	}
}

export const rowToPlace = (row: PlaceRow): Place => ({
	type: 'Feature',
	id: row.id,
	geometry:
		row.geometry === null
			? { type: 'Point', coordinates: [row.lng, row.lat] }
			: shapeGeometrySchema.parse(JSON.parse(row.geometry)),
	properties: {
		layer: row.layer,
		category: row.category,
		name: row.name,
		address: row.address,
		districtCode: row.district_code,
		neighborhoodCode: row.neighborhood_code,
		source: sourceOf(row.id),
		attributes: attributesSchema.parse(JSON.parse(row.attributes)),
	},
})
