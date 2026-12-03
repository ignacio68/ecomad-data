import { z } from 'zod'
import { CATEGORY_MAX_LENGTH, CATEGORY_PATTERN } from '../constants/category'
import {
	ADDRESS_MAX_LENGTH,
	AREA_CODE_MAX_LENGTH,
	ATTRIBUTE_KEY_MAX_LENGTH,
	ATTRIBUTE_KEY_PATTERN,
	ATTRIBUTE_TEXT_MAX_LENGTH,
	ATTRIBUTES_JSON_MAX_LENGTH,
	ATTRIBUTES_MAX_ENTRIES,
	GEOMETRY_JSON_MAX_LENGTH,
	GEOMETRY_POSITIONS_MAX_COUNT,
	LINE_MIN_POSITIONS,
	MADRID_BOUNDS,
	NAME_MAX_LENGTH,
	PARTS_MAX_COUNT,
	PLACE_ID_MAX_LENGTH,
	PLACE_ID_PATTERN,
	RING_MIN_POSITIONS,
	SOURCE_MAX_LENGTH,
	SOURCE_PATTERN,
} from '../constants/place'
import type { GeometryShape, Position } from '../types/place'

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
