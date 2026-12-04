import { z } from 'zod'
import { districtCodeOf, neighborhoodCodeOf } from '../madridAreas'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '300276'
const LAYER = 'recycling'

const CATEGORY_BY_CONTAINER_TYPE = {
	'Papel-Cartón': 'paper',
	PMB: 'packaging',
	Vidrio: 'glass',
	Orgánica: 'organic',
	Resto: 'rest',
} as const

type ContainerType = keyof typeof CATEGORY_BY_CONTAINER_TYPE

const CONTAINER_TYPES = Object.keys(CATEGORY_BY_CONTAINER_TYPE) as [
	ContainerType,
	...ContainerType[],
]

const rowSchema = z.object({
	Orden: z.string().regex(/^\d+$/),
	'Tipo Contenedor': z.enum(CONTAINER_TYPES),
	Modelo: z.string(),
	Lote: z.string(),
	Distrito: z.string(),
	Barrio: z.string(),
	Carga: z.string(),
	'Coordenda X': z.number(),
	'Coordenada Y': z.number(),
	Latitud: z.number(),
	Longitud: z.number(),
	'Código Situado': z.string().regex(/^[A-Za-z0-9_.-]+$/),
	Dirección: z.string(),
})

type Row = z.infer<typeof rowSchema>

const byOrden = (a: Row, b: Row) => Number(a.Orden) - Number(b.Orden)

const groupKey = (row: Row) =>
	`${row['Código Situado']}:${CATEGORY_BY_CONTAINER_TYPE[row['Tipo Contenedor']]}`

// The row with the lowest Orden gives the location, address and areas of
// its group, so rows of the same group with other coordinates only add units.
const toPlace = (id: string, rows: Row[]): MappedPlace => {
	const [first] = [...rows].sort(byOrden)
	const address = first.Dirección.trim()
	return {
		rowPositions: rows.map(row => [row.Longitud, row.Latitud]),
		place: {
			type: 'Feature',
			id,
			geometry: { type: 'Point', coordinates: [first.Longitud, first.Latitud] },
			properties: {
				layer: LAYER,
				category: CATEGORY_BY_CONTAINER_TYPE[first['Tipo Contenedor']],
				name: null,
				address: address === '' ? null : address,
				districtCode: districtCodeOf(first.Distrito),
				neighborhoodCode: neighborhoodCodeOf(first.Distrito, first.Barrio),
				source: SOURCE_ID,
				attributes: { units: rows.length },
			},
		},
	}
}

const mapRows = (rows: Row[]): MappedPlace[] => {
	const groups = new Map<string, Row[]>()
	for (const row of rows) {
		const key = groupKey(row)
		const group = groups.get(key)
		if (group) group.push(row)
		else groups.set(key, [row])
	}
	return [...groups].map(([key, group]) =>
		toPlace(`${SOURCE_ID}:${key}`, group),
	)
}

export const containers300276 = defineSource({
	id: SOURCE_ID,
	datasetId: '300276-0-contenedor-papel-carton-todos',
	resourceId: '300276-0-contenedor-papel-carton-todos-csv',
	format: 'csv',
	categories: Object.values(CATEGORY_BY_CONTAINER_TYPE),
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: {
		'Coordenda X': ',',
		'Coordenada Y': ',',
		Latitud: ',',
		Longitud: ',',
	},
	rowSchema,
	mapRows,
})
