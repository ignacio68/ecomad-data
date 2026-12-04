import { z } from 'zod'
import { cleanPoint } from '../cleanPoints'
import { CLEAN_POINT_CATEGORY } from '../constants/cleanPoints'
import {
	END_OF_DAY,
	MISSING_OPENING_HOURS,
	START_OF_DAY,
} from '../constants/openingHours'
import { addressKey, firstBy, groupBy, keyedAddressSchema } from '../grouping'
import { districtCodeOfNumber, neighborhoodCodeOfNumber } from '../madridAreas'
import { weekdayOf, weeklyOpeningHours } from '../openingHours'
import { textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '900026'

const rowSchema = z.object({
	'TIPO DATO': z.string(),
	UBICACIÓN: z.string(),
	COD_DISTRITO: z.string(),
	DISTRITO: z.string(),
	COD_BARRIO: z.string(),
	BARRIO: z.string(),
	'DIRECCIÓN COMPLETA': z.string(),
	VIA_CLASE: z.string(),
	VIA_PAR: z.string(),
	VIA_NOMBRE: z.string(),
	TIPO_NÚMERO: z.string(),
	NÚMERO: z.string(),
	'UTM X': z.string(),
	'UTM Y': z.string(),
	LATITUD: z.number(),
	LONGITUD: z.number(),
	'DIRECCIÓN COMPLETA AMPLIADA': keyedAddressSchema,
	DÍA_SEMANA: z.string(),
	OBSERVACIONES: z.string(),
	'RESIUDOS ADMISIBLES': z.string(),
})

type Row = z.infer<typeof rowSchema>

// Each row is one weekly stop of a whole day. A schedule with any unreadable
// day is left out entirely rather than given in part.
const openingHoursOf = (rows: Row[]) => {
	const days = rows.map(row => weekdayOf(row.DÍA_SEMANA))
	return days.every(day => day !== null)
		? weeklyOpeningHours(
				days.map(day => ({ day, start: START_OF_DAY, end: END_OF_DAY })),
			)
		: null
}

// The file has no id: rows with the same extended address are one place,
// located by the row with the lowest latitude and longitude. The extended
// address tells apart stops that share the short one, 1 km away.
const toPlace = (key: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [row.LATITUD, row.LONGITUD])
	return cleanPoint({
		id: `${SOURCE_ID}:${key}:${CLEAN_POINT_CATEGORY}`,
		source: SOURCE_ID,
		kind: 'mobile_24h',
		rowPositions: rows.map(row => [row.LONGITUD, row.LATITUD]),
		lng: first.LONGITUD,
		lat: first.LATITUD,
		name: null,
		address: textOrNull(first['DIRECCIÓN COMPLETA AMPLIADA']),
		districtCode: districtCodeOfNumber(first.COD_DISTRITO),
		neighborhoodCode: neighborhoodCodeOfNumber(first.COD_BARRIO),
		openingHours: openingHoursOf(rows),
		scheduleText: null,
		missingHoursReason: MISSING_OPENING_HOURS.unexpectedSlot,
	})
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => addressKey(row['DIRECCIÓN COMPLETA AMPLIADA']))].map(
		([key, group]) => toPlace(key, group),
	)

export const mobile24hCleanPoints900026 = defineSource({
	id: SOURCE_ID,
	datasetId: '900026-0-puntos-limpios-residuos',
	resourceId: '900026-0-puntos-limpios-residuos-csv',
	format: 'csv',
	categories: [CLEAN_POINT_CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { LATITUD: ',', LONGITUD: ',' },
	rowSchema,
	mapRows,
})
