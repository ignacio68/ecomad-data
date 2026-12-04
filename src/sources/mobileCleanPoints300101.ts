import { z } from 'zod'
import { cleanPoint } from '../cleanPoints'
import { CLEAN_POINT_CATEGORY } from '../constants/cleanPoints'
import { MISSING_OPENING_HOURS, TIME_PATTERN } from '../constants/openingHours'
import { addressKey, firstBy, groupBy, keyedAddressSchema } from '../grouping'
import { districtCodeOfNumber } from '../madridAreas'
import { weekdayOf, weeklyOpeningHours } from '../openingHours'
import { textOrNull } from '../places'
import type { WeeklySlot } from '../types/openingHours'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '300101'

const rowSchema = z.object({
	TIPO_DATO: z.string(),
	DIRECCIÓN_COMPLETA: keyedAddressSchema,
	DIRECCIÓN_AUXILIAR: z.string(),
	CLASE_VIAL: z.string(),
	NOMBRE_VIAL: z.string(),
	TIPO_NÚMERO: z.string(),
	NÚMERO: z.string(),
	COD_DISTRITO: z.string(),
	DISTRITO: z.string(),
	UTMX: z.string(),
	UTMY: z.string(),
	LATITUD: z.number(),
	LONGITUD: z.number(),
	DÍA_SEMANA: z.string(),
	TURNO: z.string(),
	HORA_INICIO: z.string(),
	HORA_FINAL: z.string(),
	'URL GOOGLE MAPS': z.string(),
	'RESIDUOS ADMISIBLES': z.string(),
})

type Row = z.infer<typeof rowSchema>

const slotOf = (row: Row): WeeklySlot | null => {
	const day = weekdayOf(row.DÍA_SEMANA)
	const start = row.HORA_INICIO.trim()
	const end = row.HORA_FINAL.trim()
	return day &&
		TIME_PATTERN.test(start) &&
		TIME_PATTERN.test(end) &&
		start < end
		? { day, start, end }
		: null
}

// Each row is one weekly stop. A schedule with any unreadable stop is left
// out entirely rather than given in part.
const openingHoursOf = (rows: Row[]) => {
	const slots = rows.map(slotOf)
	return slots.every(slot => slot !== null) ? weeklyOpeningHours(slots) : null
}

// The file has no id: rows with the same address are one place, located by
// the row with the lowest latitude and longitude.
const toPlace = (key: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [row.LATITUD, row.LONGITUD])
	return cleanPoint({
		id: `${SOURCE_ID}:${key}:${CLEAN_POINT_CATEGORY}`,
		source: SOURCE_ID,
		kind: 'mobile',
		rowPositions: rows.map(row => [row.LONGITUD, row.LATITUD]),
		lng: first.LONGITUD,
		lat: first.LATITUD,
		name: null,
		address: textOrNull(first.DIRECCIÓN_COMPLETA),
		districtCode: districtCodeOfNumber(first.COD_DISTRITO),
		neighborhoodCode: null,
		openingHours: openingHoursOf(rows),
		scheduleText: null,
		missingHoursReason: MISSING_OPENING_HOURS.unexpectedSlot,
	})
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => addressKey(row.DIRECCIÓN_COMPLETA))].map(
		([key, group]) => toPlace(key, group),
	)

export const mobileCleanPoints300101 = defineSource({
	id: SOURCE_ID,
	datasetId: '300101-0-puntos-limpios-moviles',
	resourceId: '300101-0-puntos-limpios-moviles-csv',
	format: 'csv',
	categories: [CLEAN_POINT_CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { LATITUD: 'either', LONGITUD: 'either' },
	rowSchema,
	mapRows,
})
