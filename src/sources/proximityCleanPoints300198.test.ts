import { describe, expect, it } from 'bun:test'
import { normalizeSpaces } from '../openingHours'
import { parseCsv } from '../parse'
import {
	OPENING_HOURS_BY_TEXT,
	proximityCleanPoints300198,
	proximityOpeningHours,
} from './proximityCleanPoints300198'

const row = (overrides: Record<string, unknown> = {}) => ({
	TIPO_DATO: 'Punto Limpio de Proximidad',
	DIRECCION_COMPLETA: 'Paseo de la Chopera, 10',
	'DIRECCIÓN COMPLETA AMPLIADA':
		'Paseo de la Chopera, 10 . Junta Municipal Casa del Reloj',
	CENTRO: 'Junta Municipal "Casa del Reloj" ',
	CLASE_VIAL: 'Paseo',
	NOMBRE_VIAL: 'Chopera',
	TIPO_NÚMERO: 'número',
	NÚMERO: '10',
	COD_DISTRITO: '02',
	DISTRITO: 'Arganzuela',
	'COORDENADA X': '440979,75',
	'COORDENADA Y': '4472617,96',
	LATITUD: 40.402921,
	LONGITUD: -3.695619,
	HORARIO: 'Lunes a sábado de 9:00 a 21:00.\nAgosto cerrado.',
	OBSERVACIONES: 'www.madrid.es/puntoslimpios',
	'RESIUDOS ADMISIBLES': 'http://run.gob.es/PuntoPROXIMIDADResiduos',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	proximityCleanPoints300198.mapRows(
		rows.map(raw => proximityCleanPoints300198.rowSchema.parse(raw)),
	)

describe('proximityCleanPoints300198', () => {
	it('declares the stable download URL of the CSV resource', () => {
		expect(proximityCleanPoints300198.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/300198-0-puntos-proximidad/resource/300198-1-puntos-proximidad-csv/download',
		)
	})

	it('maps a row to a proximity clean point with hours and text', () => {
		const [mapped] = mapRows([row()])
		expect(mapped.warning).toBeUndefined()
		expect(mapped.place).toEqual({
			type: 'Feature',
			id: '300198:PASEO-DE-LA-CHOPERA-10:clean_point',
			geometry: { type: 'Point', coordinates: [-3.695619, 40.402921] },
			properties: {
				layer: 'recycling',
				category: 'clean_point',
				name: 'Junta Municipal "Casa del Reloj"',
				address: 'Paseo de la Chopera, 10',
				districtCode: '02',
				neighborhoodCode: null,
				source: '300198',
				attributes: {
					kind: 'proximity',
					openingHours: 'Mo-Sa 09:00-21:00; Aug off',
					scheduleText: 'Lunes a sábado de 9:00 a 21:00.\nAgosto cerrado.',
				},
			},
		})
	})

	it.each([
		['Todos los días 24 horas. Situado en vía pública', '24/7'],
		['Todos los días 24 horas. Situado en vía pública.', '24/7'],
		[
			'Lunes a viernes de 9:00 a 20:30 horas (de septiembre a julio).\r\nCerrado festivos.',
			'Sep-Jul Mo-Fr 09:00-20:30; PH off',
		],
		[
			' Lunes a viernes de 9:00 a 14:00 y de 16:00 a 18:00.\n Julio de lunes a viernes de 9:00 a 14:00. ',
			'Mo-Fr 09:00-14:00,16:00-18:00; Jul Mo-Fr 09:00-14:00',
		],
	])('translates %p', (text, openingHours) => {
		expect(proximityOpeningHours(text)).toBe(openingHours)
	})

	it.each([
		['an unknown text', 'Lunes a viernes de 10:00 a 12:00.'],
		['an inherited property name', 'constructor'],
		['an empty text', ''],
	])('is null for %s', (_, text) => {
		expect(proximityOpeningHours(text)).toBeNull()
	})

	it('keeps a place with an unknown text, without hours', () => {
		const [mapped] = mapRows([row({ HORARIO: 'Horario por confirmar' })])
		expect(mapped.place.properties.attributes).toEqual({
			kind: 'proximity',
			scheduleText: 'Horario por confirmar',
		})
		expect(mapped.warning).toBe(
			'no openingHours: schedule text not in the table',
		)
	})

	it('only has normalized texts in the table', () => {
		for (const text of Object.keys(OPENING_HOURS_BY_TEXT)) {
			expect(normalizeSpaces(text)).toBe(text)
		}
	})

	it('translates every schedule text of the reference file', async () => {
		const text = await Bun.file('fixtures/300198/reference.csv').text()
		const { records } = parseCsv(text, proximityCleanPoints300198)
		for (const { HORARIO } of records) {
			expect(proximityOpeningHours(String(HORARIO))).not.toBeNull()
		}
	})

	it('builds one place per address, whatever the row order', () => {
		const rows = [
			row({ CENTRO: 'B', LATITUD: 40.41 }),
			row({ CENTRO: 'A', LATITUD: 40.41 }),
		]
		const [mapped] = mapRows(rows)
		expect(mapped.rowPositions).toHaveLength(2)
		expect(mapped.place.properties.name).toBe('A')
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})
})
