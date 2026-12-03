import { describe, expect, it } from 'bun:test'
import { mobile24hCleanPoints900026 } from './mobile24hCleanPoints900026'

const row = (overrides: Record<string, unknown> = {}) => ({
	'TIPO DATO': 'Punto limpio móvil 24 horas',
	UBICACIÓN: 'Vía pública',
	COD_DISTRITO: '16',
	DISTRITO: 'Hortaleza',
	COD_BARRIO: '166',
	BARRIO: 'Valdefuentes',
	'DIRECCIÓN COMPLETA': 'Avenida del Monasterio de Arlanza, 24',
	VIA_CLASE: 'Avenida',
	VIA_PAR: 'Del',
	VIA_NOMBRE: 'Monasterio de Arlanza',
	TIPO_NÚMERO: 'número',
	NÚMERO: '24',
	'UTM X': '446696,36',
	'UTM Y': '4481304,84',
	LATITUD: 40.4808324,
	LONGITUD: -3.628912758,
	'DIRECCIÓN COMPLETA AMPLIADA':
		'Avenida del Monasterio de Arlanza, 24 esquina Monasterio de Silos',
	DÍA_SEMANA: 'Miércoles',
	OBSERVACIONES: 'www.madrid.es/puntoslimpios',
	'RESIUDOS ADMISIBLES': 'Puntos Limpios Móviles 24 horas',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	mobile24hCleanPoints900026.mapRows(
		rows.map(raw => mobile24hCleanPoints900026.rowSchema.parse(raw)),
	)

describe('mobile24hCleanPoints900026', () => {
	it('declares the stable download URL', () => {
		expect(mobile24hCleanPoints900026.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/900026-0-puntos-limpios-residuos/resource/900026-0-puntos-limpios-residuos-csv/download',
		)
	})

	it('maps a stop to a 24 h clean point open that whole day', () => {
		const [mapped] = mapRows([row()])
		expect(mapped.warning).toBeUndefined()
		expect(mapped.place).toEqual({
			type: 'Feature',
			id: '900026:AVENIDA-DEL-MONASTERIO-DE-ARLANZA-24-ESQUINA-MONASTERIO-DE-SILOS:clean_point',
			geometry: { type: 'Point', coordinates: [-3.628912758, 40.4808324] },
			properties: {
				layer: 'recycling',
				category: 'clean_point',
				name: null,
				address:
					'Avenida del Monasterio de Arlanza, 24 esquina Monasterio de Silos',
				districtCode: '16',
				neighborhoodCode: '166',
				source: '900026',
				attributes: { kind: 'mobile_24h', openingHours: 'We 00:00-24:00' },
			},
		})
	})

	it.each([
		['Lunes', 'Mo'],
		['Martes', 'Tu'],
		['Miércoles', 'We'],
		['Jueves', 'Th'],
		['Viernes', 'Fr'],
		['Sábado', 'Sa'],
		['Domingo', 'Su'],
	])('reads %s as %s', (day, abbreviation) => {
		const [{ place }] = mapRows([row({ DÍA_SEMANA: day })])
		expect(place.properties.attributes.openingHours).toBe(
			`${abbreviation} 00:00-24:00`,
		)
	})

	it('tells apart stops that only share the short address', () => {
		const mapped = mapRows([
			row({
				'DIRECCIÓN COMPLETA': 'Avenida del Camino de Santiago, 50',
				'DIRECCIÓN COMPLETA AMPLIADA':
					'Avenida del Camino de Santiago, 50 c/v Santo Domingo de la Calzada',
			}),
			row({
				'DIRECCIÓN COMPLETA': 'Avenida del Camino de Santiago,50',
				'DIRECCIÓN COMPLETA AMPLIADA':
					'Avenida del Camino de Santiago, 50 esquina Valcarlos',
			}),
		])
		expect(mapped).toHaveLength(2)
	})

	it('joins the days of one address, whatever the row order', () => {
		const rows = [row({ DÍA_SEMANA: 'Domingo' }), row()]
		const [mapped] = mapRows(rows)
		expect(mapped.place.properties.attributes.openingHours).toBe(
			'We 00:00-24:00; Su 00:00-24:00',
		)
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})

	it('keeps a stop with an unknown day, without hours', () => {
		const [mapped] = mapRows([row({ DÍA_SEMANA: 'Festivos' })])
		expect(mapped.place.properties.attributes).toEqual({ kind: 'mobile_24h' })
		expect(mapped.warning).toBe('no openingHours: unexpected day or time')
	})
})
