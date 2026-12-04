import { z } from 'zod'
import { cleanPoint } from '../cleanPoints'
import { CLEAN_POINT_CATEGORY } from '../constants/cleanPoints'
import { MISSING_OPENING_HOURS } from '../constants/openingHours'
import { firstBy, groupBy } from '../grouping'
import {
	districtCodeOf,
	districtCodeOfNumber,
	neighborhoodCodeOf,
	neighborhoodCodeOfNumber,
} from '../madridAreas'
import { normalizeSpaces } from '../openingHours'
import { textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '200284'

const rowSchema = z.object({
	PK: z.string().regex(/^\d+$/),
	NOMBRE: z.string(),
	'DESCRIPCION-ENTIDAD': z.string(),
	HORARIO: z.string(),
	EQUIPAMIENTO: z.string(),
	TRANSPORTE: z.string(),
	DESCRIPCION: z.string(),
	ACCESIBILIDAD: z.string(),
	'CONTENT-URL': z.string(),
	'NOMBRE-VIA': z.string(),
	'CLASE-VIAL': z.string(),
	'TIPO-NUM': z.string(),
	NUM: z.string(),
	PLANTA: z.string(),
	PUERTA: z.string(),
	ESCALERAS: z.string(),
	ORIENTACION: z.string(),
	LOCALIDAD: z.string(),
	PROVINCIA: z.string(),
	'CODIGO-POSTAL': z.string(),
	'COD-BARRIO': z.string(),
	BARRIO: z.string(),
	'COD-DISTRITO': z.string(),
	DISTRITO: z.string(),
	'COORDENADA-X': z.string(),
	'COORDENADA-Y': z.string(),
	LATITUD: z.number(),
	LONGITUD: z.number(),
	TELEFONO: z.string(),
	FAX: z.string(),
	EMAIL: z.string(),
	TIPO: z.string(),
})

type Row = z.infer<typeof rowSchema>

// Every fixed clean point shares one schedule text, written with or without
// accents and periods. Only the hours may change.
const SCHEDULE_RULE =
	/^de lunes a sabados de (\d{1,2}) a (\d{1,2}) horas domingos y festivos de (\d{1,2}) a (\d{1,2}) horas los dias 24 y 31 de diciembre de (\d{1,2}) a (\d{1,2}) horas cerrado dias 25 de diciembre y 1 y 6 de enero$/

const MAX_HOUR = 24

const ruleText = (text: string) =>
	normalizeSpaces(
		text
			.normalize('NFD')
			.replace(/\p{M}/gu, '')
			.toLowerCase()
			.replace(/\./g, ' '),
	)

const range = (start: string, end: string) =>
	`${start.padStart(2, '0')}:00-${end.padStart(2, '0')}:00`

export const fixedOpeningHours = (text: string) => {
	const hours = ruleText(text).match(SCHEDULE_RULE)?.slice(1)
	if (!hours || hours.some(hour => Number(hour) > MAX_HOUR)) return null
	const [weekStart, weekEnd, sundayStart, sundayEnd, eveStart, eveEnd] = hours
	const ranges = [
		[weekStart, weekEnd],
		[sundayStart, sundayEnd],
		[eveStart, eveEnd],
	]
	if (ranges.some(([start, end]) => Number(start) >= Number(end))) return null
	return [
		`Mo-Sa ${range(weekStart, weekEnd)}`,
		`Su,PH ${range(sundayStart, sundayEnd)}`,
		`Dec 24,Dec 31 ${range(eveStart, eveEnd)}`,
		'Dec 25,Jan 01,Jan 06 off',
	].join('; ')
}

const address = (row: Row) => {
	const street = textOrNull(`${row['CLASE-VIAL']} ${row['NOMBRE-VIA']}`)
	const number = row.NUM.trim()
	return street && number !== '' && number !== '0'
		? `${street}, ${number}`
		: street
}

// COD-BARRIO is the neighborhood number inside the district ('3' in
// FUENCARRAL-EL PARDO is '083'); names are the fallback when codes are empty.
const neighborhoodCode = (row: Row) => {
	const district = districtCodeOfNumber(row['COD-DISTRITO'])
	const neighborhood = row['COD-BARRIO'].trim()
	return district && /^\d$/.test(neighborhood)
		? neighborhoodCodeOfNumber(`${district}${neighborhood}`)
		: neighborhoodCodeOf(row.DISTRITO, row.BARRIO)
}

const toPlace = (id: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [row.LATITUD, row.LONGITUD])
	return cleanPoint({
		id: `${SOURCE_ID}:${id}`,
		source: SOURCE_ID,
		kind: 'fixed',
		rowPositions: rows.map(row => [row.LONGITUD, row.LATITUD]),
		lng: first.LONGITUD,
		lat: first.LATITUD,
		name: textOrNull(first.NOMBRE),
		address: address(first),
		districtCode: districtCodeOf(first.DISTRITO),
		neighborhoodCode: neighborhoodCode(first),
		openingHours: fixedOpeningHours(first.HORARIO),
		scheduleText: textOrNull(first.HORARIO),
		missingHoursReason: MISSING_OPENING_HOURS.unmatchedRule,
	})
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => row.PK)].map(([id, group]) => toPlace(id, group))

export const fixedCleanPoints200284 = defineSource({
	id: SOURCE_ID,
	datasetId: '200284-0-puntos-limpios-fijos',
	resourceId: '200284-0-puntos-limpios-fijos-csv',
	format: 'csv',
	categories: [CLEAN_POINT_CATEGORY],
	encoding: 'windows-1252',
	delimiter: ';',
	decimalColumns: { LATITUD: '.', LONGITUD: '.' },
	rowSchema,
	mapRows,
})
