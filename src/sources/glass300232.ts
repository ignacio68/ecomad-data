import { z } from 'zod'
import { firstBy, groupBy } from '../grouping'
import { districtCodeOfNumber } from '../madridAreas'
import { recyclingPoint, textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '300232'
// Same category as the glass of 300276: the advertising is not an attribute.
const CATEGORY = 'glass'

const rowSchema = z.object({
	'CODIGO CONTENEDOR': z.string().regex(/^[A-Za-z0-9]+$/),
	'CODIGO J.M.': z.string(),
	DISTRITO: z.string(),
	VIAL: z.string(),
	DIRECCION: z.string(),
	NUMERO: z.string(),
	'COORD UTM ETRS89 X': z.string(),
	'COORD UTM ETRS89 Y': z.string(),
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
			// NOMBRE holds the full address ('CALLE CAVA ALTA,1').
			address: textOrNull(first.NOMBRE),
			districtCode: districtCodeOfNumber(first['CODIGO J.M.']),
			neighborhoodCode: null,
			attributes: { units: rows.length },
		}),
	}
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => row['CODIGO CONTENEDOR'])].map(([code, group]) =>
		toPlace(code, group),
	)

export const glass300232 = defineSource({
	id: SOURCE_ID,
	datasetId: '300232-0-contenedores-vidrio-publicidad',
	resourceId: '300232-2-contenedores-vidrio-publicidad-csv',
	format: 'csv',
	categories: [CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { LONGITUD: '.', LATITUD: '.' },
	rowSchema,
	mapRows,
})
