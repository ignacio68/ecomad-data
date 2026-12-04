import { z } from 'zod'
import { firstBy, groupBy } from '../grouping'
import { districtCodeOfNumber } from '../madridAreas'
import { recyclingPoint, textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '300384'
const CATEGORY = 'battery'

const rowSchema = z.object({
	'CODIGO SOPORTE': z.string().regex(/^[A-Za-z0-9]+$/),
	'TIPO SOPORTE': z.string(),
	'CODIGO J.M.': z.string(),
	DISTRITO: z.string(),
	VIAL: z.string(),
	DIRECCION: z.string(),
	NUMERO: z.string(),
	'COORD X UTM ETRS89': z.string(),
	'COORD Y UTM ETRS89': z.string(),
	'FECHA PUESTA EN SERVICIO': z.string(),
	LONGITUD: z.number(),
	LATITUD: z.number(),
	NOMBRE: z.string(),
})

type Row = z.infer<typeof rowSchema>

// A repeated code is one place, located by its lowest latitude and longitude.
const toPlace = (code: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [row.LATITUD, row.LONGITUD])
	return {
		rowPositions: rows.map(row => [row.LONGITUD, row.LATITUD]),
		place: recyclingPoint({
			id: `${SOURCE_ID}:${code}`,
			source: SOURCE_ID,
			category: CATEGORY,
			lng: first.LONGITUD,
			lat: first.LATITUD,
			name: null,
			// NOMBRE holds the full address ('AVENIDA ALBUFERA,246').
			address: textOrNull(first.NOMBRE),
			districtCode: districtCodeOfNumber(first['CODIGO J.M.']),
			neighborhoodCode: null,
			attributes: { units: rows.length },
		}),
	}
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => row['CODIGO SOPORTE'])].map(([code, group]) =>
		toPlace(code, group),
	)

export const batteryMupis300384 = defineSource({
	id: SOURCE_ID,
	datasetId: '300384-0-mupi-pilas',
	resourceId: '300384-0-mupi-pilas-csv',
	format: 'csv',
	categories: [CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { LONGITUD: '.', LATITUD: '.' },
	rowSchema,
	mapRows,
})
