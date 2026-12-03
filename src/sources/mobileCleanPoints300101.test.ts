import { describe, expect, it } from 'bun:test'
import { mobileCleanPoints300101 } from './mobileCleanPoints300101'

const row = (overrides: Record<string, unknown> = {}) => ({
	TIPO_DATO: 'PUNTO LIMPIO MOVIL',
	DIRECCIÓN_COMPLETA: 'CALLE ARRIETA, 15',
	DIRECCIÓN_AUXILIAR: 'NULL',
	CLASE_VIAL: 'CALLE',
	NOMBRE_VIAL: 'ARRIETA',
	TIPO_NÚMERO: 'NUMERO',
	NÚMERO: '15',
	COD_DISTRITO: '1',
	DISTRITO: 'CENTRO',
	UTMX: '439675,8',
	UTMY: '4474526,4',
	LATITUD: 40.41918013,
	LONGITUD: -3.711069993,
	DÍA_SEMANA: 'LUNES',
	TURNO: 'MAÑANA',
	HORA_INICIO: '07:45',
	HORA_FINAL: '09:45',
	'URL GOOGLE MAPS': 'https://goo.gl/maps/x',
	'RESIDUOS ADMISIBLES': 'http://run.gob.es/PuntoMOVILResiduos',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	mobileCleanPoints300101.mapRows(
		rows.map(raw => mobileCleanPoints300101.rowSchema.parse(raw)),
	)

describe('mobileCleanPoints300101', () => {
	it('declares the stable download URL and either separator', () => {
		expect(mobileCleanPoints300101.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/300101-0-puntos-limpios-moviles/resource/300101-0-puntos-limpios-moviles-csv/download',
		)
		expect(mobileCleanPoints300101.decimalColumns).toEqual({
			LATITUD: 'either',
			LONGITUD: 'either',
		})
	})

	it('maps a stop to a mobile clean point with its weekly hours', () => {
		const [mapped] = mapRows([row()])
		expect(mapped.warning).toBeUndefined()
		expect(mapped.place).toEqual({
			type: 'Feature',
			id: '300101:CALLE-ARRIETA-15:clean_point',
			geometry: { type: 'Point', coordinates: [-3.711069993, 40.41918013] },
			properties: {
				layer: 'recycling',
				category: 'clean_point',
				name: null,
				address: 'CALLE ARRIETA, 15',
				districtCode: '01',
				neighborhoodCode: null,
				source: '300101',
				attributes: { kind: 'mobile', openingHours: 'Mo 07:45-09:45' },
			},
		})
	})

	it.each([
		['LUNES', 'Mo'],
		['MARTES', 'Tu'],
		['MIERCOLES', 'We'],
		['JUEVES', 'Th'],
		['VIERNES', 'Fr'],
		['SABADO', 'Sa'],
		['DOMINGO', 'Su'],
	])('reads %s as %s', (day, abbreviation) => {
		const [{ place }] = mapRows([
			row({ DÍA_SEMANA: day, HORA_INICIO: '19:00', HORA_FINAL: '21:00' }),
		])
		expect(place.properties.attributes.openingHours).toBe(
			`${abbreviation} 19:00-21:00`,
		)
	})

	it('joins the stops of one address, whatever the row order', () => {
		const rows = [
			row({ DÍA_SEMANA: 'JUEVES', HORA_INICIO: '16:45', HORA_FINAL: '18:45' }),
			row({ LATITUD: 40.4 }),
		]
		const [mapped] = mapRows(rows)
		expect(mapped.rowPositions).toHaveLength(2)
		expect(mapped.place.geometry.coordinates).toEqual([-3.711069993, 40.4])
		expect(mapped.place.properties.attributes.openingHours).toBe(
			'Mo 07:45-09:45; Th 16:45-18:45',
		)
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})

	it.each([
		['an unknown day', { DÍA_SEMANA: 'FESTIVOS' }],
		['a time without minutes', { HORA_INICIO: '7' }],
		['a range that ends before it starts', { HORA_FINAL: '07:00' }],
	])('keeps a stop with %s, without hours', (_, overrides) => {
		const [mapped] = mapRows([row(overrides)])
		expect(mapped.place.properties.attributes).toEqual({ kind: 'mobile' })
		expect(mapped.warning).toBe('no openingHours: unexpected day or time')
	})
})
