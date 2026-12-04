import { z } from 'zod'
import { addressKey, firstBy, groupBy, keyedAddressSchema } from '../grouping'
import { districtCodeOf } from '../madridAreas'
import { recyclingPoint, textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '300196'
const CATEGORY = 'oil'

const rowSchema = z.object({
	'TIPO DATO': z.string(),
	'TIPO  SITUADO': z.string(),
	DISTRITO: z.string(),
	'DIRECCION COMPLETA': keyedAddressSchema,
	CLASE_VIAL: z.string(),
	NOMBRE_VIAL: z.string(),
	NUM: z.string(),
	'COORDENADA X': z.string(),
	'COORDENADA Y': z.string(),
	LATITUD: z.number(),
	LONGITUD: z.number(),
	'DIRECCIÓN COMPLETA AMPLIADA': z.string(),
})

type Row = z.infer<typeof rowSchema>

// The file has no id: rows with the same address are one place, located by
// the row with the lowest latitude and longitude.
const toPlace = (key: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [row.LATITUD, row.LONGITUD])
	return {
		rowPositions: rows.map(row => [row.LONGITUD, row.LATITUD]),
		place: recyclingPoint({
			id: `${SOURCE_ID}:${key}:${CATEGORY}`,
			source: SOURCE_ID,
			category: CATEGORY,
			lng: first.LONGITUD,
			lat: first.LATITUD,
			name: null,
			address: textOrNull(first['DIRECCION COMPLETA']),
			districtCode: districtCodeOf(first.DISTRITO),
			neighborhoodCode: null,
			attributes: { units: rows.length },
		}),
	}
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => addressKey(row['DIRECCION COMPLETA']))].map(
		([key, group]) => toPlace(key, group),
	)

export const oil300196 = defineSource({
	id: SOURCE_ID,
	datasetId: '300196-0-contenedor-aceitevegetal-usado',
	resourceId: '300196-0-contenedor-aceitevegetal-usado-csv',
	format: 'csv',
	categories: [CATEGORY],
	encoding: 'windows-1252',
	delimiter: ';',
	decimalColumns: { LATITUD: ',', LONGITUD: ',' },
	rowSchema,
	mapRows,
})
