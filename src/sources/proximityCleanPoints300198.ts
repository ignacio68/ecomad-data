import { z } from 'zod'
import { cleanPoint } from '../cleanPoints'
import { CLEAN_POINT_CATEGORY } from '../constants/cleanPoints'
import { MISSING_OPENING_HOURS } from '../constants/openingHours'
import { addressKey, firstBy, groupBy, keyedAddressSchema } from '../grouping'
import { districtCodeOfNumber } from '../madridAreas'
import { normalizeSpaces } from '../openingHours'
import { textOrNull } from '../places'
import type { MappedPlace } from '../types/source'
import { defineSource } from './defineSource'

const SOURCE_ID = '300198'

// Reviewed by hand: each schedule text of the source, with its spaces
// normalized, and its opening_hours. A text missing here leaves the place
// without openingHours and shows up as a warning in the run summary.
export const OPENING_HOURS_BY_TEXT: Readonly<Record<string, string>> = {
	'Todos los días 24 horas. Situado en vía pública': '24/7',
	'Todos los días 24 horas. Situado en vía pública.': '24/7',
	'Todos los días de 9:00 a 22:00.': 'Mo-Su 09:00-22:00',
	'Lunes a domingo de 9:00 a 22:00.': 'Mo-Su 09:00-22:00',
	'Lunes a domingo de 9:30 a 14:00 y de 16:00 a 20:30.':
		'Mo-Su 09:30-14:00,16:00-20:30',
	// Assumption accepted by Ignacio: no days given, so every day, with the
	// same hours in winter and summer.
	'Invierno de 9:00 a 21:00. Verano de 9:00 a 21:00.': 'Mo-Su 09:00-21:00',
	// Assumption accepted by Ignacio: no days given, so every day.
	'de 7:00 a 24:00 horas.': 'Mo-Su 07:00-24:00',
	'Lunes a sábado de 9:00 a 21:00. Agosto cerrado.':
		'Mo-Sa 09:00-21:00; Aug off',
	'Lunes a viernes de 9:00 a 14:00.': 'Mo-Fr 09:00-14:00',
	'Lunes a viernes de 8:15 a 18:00.': 'Mo-Fr 08:15-18:00',
	'Lunes a viernes de 9:00 a 14:00 y de 17:00 a 19:00.':
		'Mo-Fr 09:00-14:00,17:00-19:00',
	'Lunes a Viernes de 9:00 a 13:30 y de 17:00 a 19:00.':
		'Mo-Fr 09:00-13:30,17:00-19:00',
	'Lunes a viernes: de 9:30 a 14:00 y de 16:00 a 20:30.':
		'Mo-Fr 09:30-14:00,16:00-20:30',
	'Lunes a viernes de 9:00 a 13:45 y de 17:00 a 18:45. Agosto cerrado.':
		'Mo-Fr 09:00-13:45,17:00-18:45; Aug off',
	'Lunes a viernes de 10:00 a 13:30 y de 17 a 18:30 horas. Cerrado Agosto.':
		'Mo-Fr 10:00-13:30,17:00-18:30; Aug off',
	'Lunes a viernes de 8:00 a 21:30 horas. Sábados, domingos y festivos de 9:00 a 20:00 horas.':
		'Mo-Fr 08:00-21:30; Sa,Su,PH 09:00-20:00',
	'Lunes a viernes de 9:00 a 20:30. Sábados y domingos de 9:00 a 14:30.':
		'Mo-Fr 09:00-20:30; Sa,Su 09:00-14:30',
	'Lunes a viernes de 8:30 a 21:30. Sábados de 10:00 a 15:00 y de 16:00 a 21:30.':
		'Mo-Fr 08:30-21:30; Sa 10:00-15:00,16:00-21:30',
	'Lunes a viernes de 9:00 a 22:00 horas. Sábados y domingos de 9:00 a 21:00 horas.':
		'Mo-Fr 09:00-22:00; Sa,Su 09:00-21:00',
	'Lunes a viernes de 9:00 a 22:00. Sábados y domingos de 10:00 a 22:00.':
		'Mo-Fr 09:00-22:00; Sa,Su 10:00-22:00',
	'Lunes a Viernes de 17:00 a 21:00. Sábados y domingos de 9:00 a 18:00.':
		'Mo-Fr 17:00-21:00; Sa,Su 09:00-18:00',
	'Lunes a viernes de 9:00 a 21:00. Fines de semana y festivos de 10:00 a 14:00 y de 16:00 a 21:00.':
		'Mo-Fr 09:00-21:00; Sa,Su,PH 10:00-14:00,16:00-21:00',
	'Lunes a viernes de 8:00 a 23:00. Sábados de 9:00 a 22:00. Domingos y festivos de 9:00 a 15.':
		'Mo-Fr 08:00-23:00; Sa 09:00-22:00; Su,PH 09:00-15:00',
	'Lunes a jueves de 8:30 a 15:00. Viernes de 8:30 a 14:00. Sábados y domingos cerrado':
		'Mo-Th 08:30-15:00; Fr 08:30-14:00; Sa,Su off',
	'Lunes a viernes de 7:00 a 22:45. Sábados de 8:00 a 20:45. Domingos y festivos de 8:00 a 14:45 horas. Cerrado días 25 de Diciembre, 1 de enero y 1 de mayo.':
		'Mo-Fr 07:00-22:45; Sa 08:00-20:45; Su,PH 08:00-14:45; Dec 25,Jan 01,May 01 off',
	'Lunes a viernes de 8:45 a 20:30 horas. Sábados y domingos de 8:45 a 14:15 horas. Cerrado festivos y días 24 y 31 de diciembre.':
		'Mo-Fr 08:45-20:30; Sa,Su 08:45-14:15; PH off; Dec 24,Dec 31 off',
	'Lunes a viernes de 9:00 a 20:30 horas (de septiembre a julio). Cerrado festivos.':
		'Sep-Jul Mo-Fr 09:00-20:30; PH off',
	'Lunes a viernes de 8:30 a 14:30 y de 14:45 a 21:00. Sábados, domingos y festivos de 8:30 a 15:00. Cerrado días 24, 25 y 31 de diciembre, 1 de enero y 1 de mayo.':
		'Mo-Fr 08:30-14:30,14:45-21:00; Sa,Su,PH 08:30-15:00; Dec 24,Dec 25,Dec 31,Jan 01,May 01 off',
	'Lunes a viernes de 9:00 a 14:00 y de 16:00 a 18:00. Julio de lunes a viernes de 9:00 a 14:00.':
		'Mo-Fr 09:00-14:00,16:00-18:00; Jul Mo-Fr 09:00-14:00',
	'Lunes a viernes de 8:30 a 14:00. Cerrado agosto, los sábados y los días 24 y 31 de diciembre.':
		'Mo-Fr 08:30-14:00; Aug off; Dec 24,Dec 31 off',
	'Lunes a viernes, de 9:30 a 13:30. Lunes a jueves 16:30 a 18:00. Julio de lunes a viernes de 9:30 a 13:30.':
		'Mo-Th 09:30-13:30,16:30-18:00; Fr 09:30-13:30; Jul Mo-Fr 09:30-13:30',
	'Lunes a jueves de 9:30 a 13:30 y de 16:30 a 19:30. Viernes de 9:30 a 13:30 horas. Durante julio de 9:00 a 14:00 de lunes a viernes.':
		'Mo-Th 09:30-13:30,16:30-19:30; Fr 09:30-13:30; Jul Mo-Fr 09:00-14:00',
	'Lunes a viernes de 9:30 a 14:00 y de 15:30 a 20:00. Del 15 de junio al 15 de septiembre de lunes a viernes de 8:30 a 20:00. Cerrado festivos y los días 24 y 31 de diciembre.':
		'Mo-Fr 09:30-14:00,15:30-20:00; Jun 15-Sep 15 Mo-Fr 08:30-20:00; PH off; Dec 24,Dec 31 off',
	// Interpretation accepted by Ignacio: a holiday on a Sunday is closed.
	'Lunes a viernes de 8:30 a 21:00. Sábados y festivos de 9:00 a 14:00. Cerrado domingos, días 24, 25 y 31 de diciembre, 1 de enero y 1 de mayo.':
		'Mo-Fr 08:30-21:00; Sa,PH 09:00-14:00; Su off; Dec 24,Dec 25,Dec 31,Jan 01,May 01 off',
	'Lunes a viernes de 8:45 a 20:30. Sábados, domingos y festivos de 8:45 a 14:30. Cerrado agosto y los días 24, 25 y 31 de diciembre, 1 de enero y 1 de mayo.':
		'Mo-Fr 08:45-20:30; Sa,Su,PH 08:45-14:30; Aug off; Dec 24,Dec 25,Dec 31,Jan 01,May 01 off',
	// Interpretation accepted by Ignacio: every holiday of the year is closed,
	// not only those of August.
	'Lunes a domingo de 9:00 a 20:30. Cerrado festivos y fines de semana del mes agosto. Cerrado días 24, 25 y 31 de diciembre, 1 de enero y 1 de mayo.':
		'Mo-Su 09:00-20:30; PH off; Aug Sa,Su off; Dec 24,Dec 25,Dec 31,Jan 01,May 01 off',
	'Lunes a viernes de 9:00 a 21:00. Cerrado sábados, domingos y festivos. Cerrado agosto y durante los días 24, 25 y 31 de diciembre, 1 de enero y 1 de mayo.':
		'Mo-Fr 09:00-21:00; PH off; Aug off; Dec 24,Dec 25,Dec 31,Jan 01,May 01 off',
	'Lunes a domingo de 9:00 a 20:30. Cerrado agosto y los días 24, 25 y 31 de diciembre, 1 de enero y 1 de mayo.':
		'Mo-Su 09:00-20:30; Aug off; Dec 24,Dec 25,Dec 31,Jan 01,May 01 off',
}

export const proximityOpeningHours = (text: string) => {
	const key = normalizeSpaces(text)
	return Object.hasOwn(OPENING_HOURS_BY_TEXT, key)
		? OPENING_HOURS_BY_TEXT[key]
		: null
}

const rowSchema = z.object({
	TIPO_DATO: z.string(),
	DIRECCION_COMPLETA: keyedAddressSchema,
	'DIRECCIÓN COMPLETA AMPLIADA': z.string(),
	CENTRO: z.string(),
	CLASE_VIAL: z.string(),
	NOMBRE_VIAL: z.string(),
	TIPO_NÚMERO: z.string(),
	NÚMERO: z.string(),
	COD_DISTRITO: z.string(),
	DISTRITO: z.string(),
	'COORDENADA X': z.string(),
	'COORDENADA Y': z.string(),
	LATITUD: z.number(),
	LONGITUD: z.number(),
	HORARIO: z.string(),
	OBSERVACIONES: z.string(),
	'RESIUDOS ADMISIBLES': z.string(),
})

type Row = z.infer<typeof rowSchema>

// The file has no id: rows with the same address are one place, located and
// described by the row with the lowest latitude, longitude and centre name.
const toPlace = (key: string, rows: [Row, ...Row[]]): MappedPlace => {
	const first = firstBy(rows, row => [row.LATITUD, row.LONGITUD, row.CENTRO])
	return cleanPoint({
		id: `${SOURCE_ID}:${key}:${CLEAN_POINT_CATEGORY}`,
		source: SOURCE_ID,
		kind: 'proximity',
		rowPositions: rows.map(row => [row.LONGITUD, row.LATITUD]),
		lng: first.LONGITUD,
		lat: first.LATITUD,
		name: textOrNull(first.CENTRO),
		address: textOrNull(first.DIRECCION_COMPLETA),
		districtCode: districtCodeOfNumber(first.COD_DISTRITO),
		neighborhoodCode: null,
		openingHours: proximityOpeningHours(first.HORARIO),
		scheduleText: textOrNull(first.HORARIO),
		missingHoursReason: MISSING_OPENING_HOURS.unknownText,
	})
}

const mapRows = (rows: Row[]) =>
	[...groupBy(rows, row => addressKey(row.DIRECCION_COMPLETA))].map(
		([key, group]) => toPlace(key, group),
	)

export const proximityCleanPoints300198 = defineSource({
	id: SOURCE_ID,
	datasetId: '300198-0-puntos-proximidad',
	resourceId: '300198-1-puntos-proximidad-csv',
	format: 'csv',
	categories: [CLEAN_POINT_CATEGORY],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { LATITUD: '.', LONGITUD: '.' },
	rowSchema,
	mapRows,
})
