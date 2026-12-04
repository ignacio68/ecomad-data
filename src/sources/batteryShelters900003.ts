import { z } from 'zod'
import { firstBy, groupBy } from '../grouping'
import { districtCodeOfNumber } from '../madridAreas'
import { recyclingPoint, textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineBundledSource } from './defineSource'

const SOURCE_ID = '900003'
// Same category as the battery mupis of 300384.
const CATEGORY = 'battery'

const rowSchema = z.object({
	Parada: z.string().regex(/^\d+$/),
	'nodo Inter Urbano': z.string(),
	'TIPO MOBILIARIO (ACTUAL)': z.string(),
	COD_DIS: z.string(),
	DISTRITO: z.string(),
	DIRECCIÓN: z.string(),
	VIAL: z.string(),
	Nº: z.string(),
	emplazamiento: z.string(),
	sentido: z.string(),
	Direccion_completa: z.string(),
	'Coord ED50_X': z.string(),
	'Coord ED50_Y': z.string(),
	// Every row has a battery container; any other value is not one.
	'CONT PILAS': z.literal('SI'),
	'nº_linea EMT': z.string(),
	'X ETRS89 U.T.M.': z.string(),
	'Y ETRS89 U.T.M.': z.string(),
	Longitud: z.number(),
	Latitud: z.number(),
})

type Row = z.infer<typeof rowSchema>

// A stop with two bus shelters is one place, located and described by the
// shelter with the lowest latitude, longitude and address.
const toPlace = (stop: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [
		row.Latitud,
		row.Longitud,
		row.Direccion_completa,
	])
	return {
		rowPositions: rows.map(row => [row.Longitud, row.Latitud]),
		place: recyclingPoint({
			id: `${SOURCE_ID}:${stop}`,
			source: SOURCE_ID,
			category: CATEGORY,
			lng: first.Longitud,
			lat: first.Latitud,
			name: null,
			address: textOrNull(first.Direccion_completa),
			districtCode: districtCodeOfNumber(first.COD_DIS),
			neighborhoodCode: null,
			attributes: { units: rows.length },
		}),
	}
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => row.Parada)].map(([stop, group]) =>
		toPlace(stop, group),
	)

// Only published as an XLSX hosted by the EMT: the pipeline reads a copy
// converted to CSV (data/900003/README.md).
export const batteryShelters900003 = defineBundledSource({
	id: SOURCE_ID,
	datasetId: '900003-0-contenedores-pilas-marquesinas',
	bundledPath: 'data/900003/marquesinas-pilas.csv',
	format: 'csv',
	categories: [CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { Longitud: '.', Latitud: '.' },
	rowSchema,
	mapRows,
})
