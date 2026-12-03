import { describe, expect, it } from 'bun:test'
import { decodeText, parseCsv } from '../parse'
import {
	fixedCleanPoints200284,
	fixedOpeningHours,
} from './fixedCleanPoints200284'

const SCHEDULE =
	'De lunes a sábados de 8 a 20 horas. Domingos y festivos de 9 a 14 horas. Los días 24 y 31 de diciembre de 9 a 14 horas. Cerrado días 25 de diciembre y 1 y 6 de enero.'
const OPENING_HOURS =
	'Mo-Sa 08:00-20:00; Su,PH 09:00-14:00; Dec 24,Dec 31 09:00-14:00; Dec 25,Jan 01,Jan 06 off'

const row = (overrides: Record<string, unknown> = {}) => ({
	PK: '13890',
	NOMBRE:
		'Punto Limpio Fijo del Ayuntamiento de Madrid. Distrito de Fuencarral - El Pardo',
	'DESCRIPCION-ENTIDAD': '',
	HORARIO: SCHEDULE,
	EQUIPAMIENTO: '',
	TRANSPORTE: 'Bus: 67',
	DESCRIPCION: 'El traslado de residuos...',
	ACCESIBILIDAD: '0',
	'CONTENT-URL': 'http://www.madrid.es/x',
	'NOMBRE-VIA': 'UBEDA',
	'CLASE-VIAL': 'CALLE',
	'TIPO-NUM': 'V',
	NUM: '4',
	PLANTA: '',
	PUERTA: '',
	ESCALERAS: '',
	ORIENTACION: '',
	LOCALIDAD: 'MADRID',
	PROVINCIA: 'MADRID',
	'CODIGO-POSTAL': '28034',
	'COD-BARRIO': '3',
	BARRIO: 'PEÑA GRANDE',
	'COD-DISTRITO': '8',
	DISTRITO: 'FUENCARRAL-EL PARDO',
	'COORDENADA-X': '439385',
	'COORDENADA-Y': '4481739',
	LATITUD: 40.48225121586361,
	LONGITUD: -3.71646391915977,
	TELEFONO: '',
	FAX: '',
	EMAIL: '',
	TIPO: '/contenido/entidadesYorganismos/PuntosLimpiosFijos',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	fixedCleanPoints200284.mapRows(
		rows.map(raw => fixedCleanPoints200284.rowSchema.parse(raw)),
	)

describe('fixedCleanPoints200284', () => {
	it('declares the stable download URL and windows-1252', () => {
		expect(fixedCleanPoints200284.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/200284-0-puntos-limpios-fijos/resource/200284-0-puntos-limpios-fijos-csv/download',
		)
		expect(fixedCleanPoints200284.encoding).toBe('windows-1252')
	})

	it('decodes ñ and accents in the reference file', async () => {
		const bytes = await Bun.file('fixtures/200284/reference.csv').bytes()
		const { records } = parseCsv(
			decodeText(bytes, fixedCleanPoints200284.encoding),
			fixedCleanPoints200284,
		)
		const neighborhoods = records.map(record => record.BARRIO)
		const names = records.map(record => record.NOMBRE)
		expect(neighborhoods).toContain('PEÑA GRANDE')
		expect(names).toContain(
			'Punto Limpio Fijo del Ayuntamiento de Madrid. Distrito de Vicálvaro',
		)
	})

	it('maps a row to a fixed clean point with its hours and text', () => {
		const [mapped] = mapRows([row()])
		expect(mapped.warning).toBeUndefined()
		expect(mapped.place).toEqual({
			type: 'Feature',
			id: '200284:13890',
			geometry: {
				type: 'Point',
				coordinates: [-3.71646391915977, 40.48225121586361],
			},
			properties: {
				layer: 'recycling',
				category: 'clean_point',
				name: 'Punto Limpio Fijo del Ayuntamiento de Madrid. Distrito de Fuencarral - El Pardo',
				address: 'CALLE UBEDA, 4',
				districtCode: '08',
				neighborhoodCode: '083',
				source: '200284',
				attributes: {
					kind: 'fixed',
					openingHours: OPENING_HOURS,
					scheduleText: SCHEDULE,
				},
			},
		})
	})

	it('takes the neighborhood from its name when the codes are empty', () => {
		const [{ place }] = mapRows([
			row({
				'COD-DISTRITO': '',
				'COD-BARRIO': '',
				DISTRITO: 'VICALVARO',
				BARRIO: 'VALDEBERNARDO',
			}),
		])
		expect(place.properties.districtCode).toBe('19')
		expect(place.properties.neighborhoodCode).toBe('192')
	})

	it('leaves out the number 0 of the address', () => {
		const [{ place }] = mapRows([row({ NUM: '0' })])
		expect(place.properties.address).toBe('CALLE UBEDA')
	})

	describe('fixedOpeningHours', () => {
		it.each([
			['the text of the source', SCHEDULE],
			[
				'the variant without accent and period',
				'De lunes a sabados de 8 a 20 horas. Domingos y festivos de 9 a 14 horas. Los días 24 y 31 de diciembre de 9 a 14 horas Cerrado días 25 de diciembre y 1 y 6 de enero.',
			],
			['extra spaces and line breaks', ` ${SCHEDULE.replace('. ', '.\n  ')} `],
		])('reads %s', (_, text) => {
			expect(fixedOpeningHours(text)).toBe(OPENING_HOURS)
		})

		it('follows a change of hours', () => {
			expect(
				fixedOpeningHours(SCHEDULE.replace('de 8 a 20', 'de 7 a 21')),
			).toBe(
				'Mo-Sa 07:00-21:00; Su,PH 09:00-14:00; Dec 24,Dec 31 09:00-14:00; Dec 25,Jan 01,Jan 06 off',
			)
		})

		it.each([
			['another text', 'De lunes a viernes de 8 a 20 horas.'],
			['an hour after 24', SCHEDULE.replace('de 8 a 20', 'de 8 a 25')],
			[
				'a range that ends before it starts',
				SCHEDULE.replace('de 8 a 20', 'de 20 a 8'),
			],
			['an empty text', ''],
		])('is null for %s', (_, text) => {
			expect(fixedOpeningHours(text)).toBeNull()
		})
	})

	it('keeps a place whose text does not match the rule, without hours', () => {
		const [mapped] = mapRows([row({ HORARIO: 'Cerrado por obras' })])
		expect(mapped.place.properties.attributes).toEqual({
			kind: 'fixed',
			scheduleText: 'Cerrado por obras',
		})
		expect(mapped.warning).toBe(
			'no openingHours: schedule text does not match the rule',
		)
	})
})
