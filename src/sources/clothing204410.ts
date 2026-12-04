import { z } from 'zod'
import { addressKey, firstBy, groupBy, keyedAddressSchema } from '../grouping'
import { districtCodeOfNumber, neighborhoodCodeOfNumber } from '../madridAreas'
import { recyclingPoint, textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '204410'
const CATEGORY = 'clothing'

const rowSchema = z.object({
	TIPO_DATO: z.string(),
	LOTE: z.string(),
	COD_DIST: z.string(),
	DISTRITO: z.string(),
	COD_BARRIO: z.string(),
	BARRIO: z.string(),
	'DIRECCION COMPLETA': keyedAddressSchema,
	VIA_CLASE: z.string(),
	VIA_PAR: z.string(),
	VIA_NOMBRE: z.string(),
	TIPO_NUMERO: z.string(),
	NUMERO: z.string(),
	UTM_X: z.string(),
	UTM_Y: z.string(),
	LATITUD: z.number(),
	LONGITUD: z.number(),
	'DIRECCIÓN COMPLETA AMPLIADA': z.string(),
	'MÁS INFORMACIÓN': z.string(),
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
			districtCode: districtCodeOfNumber(first.COD_DIST),
			neighborhoodCode: neighborhoodCodeOfNumber(first.COD_BARRIO),
			attributes: { units: rows.length },
		}),
	}
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => addressKey(row['DIRECCION COMPLETA']))].map(
		([key, group]) => toPlace(key, group),
	)

export const clothing204410 = defineSource({
	id: SOURCE_ID,
	datasetId: '204410-0-contenedores-ropa',
	resourceId: '204410-0-contenedores-ropa-csv',
	format: 'csv',
	categories: [CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { LATITUD: 'either', LONGITUD: 'either' },
	rowSchema,
	mapRows,
})
