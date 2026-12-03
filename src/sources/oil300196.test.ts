import { describe, expect, it } from 'bun:test'
import { decodeText, parseCsv } from '../parse'
import { oil300196 } from './oil300196'

const row = (overrides: Record<string, unknown> = {}) => ({
	'TIPO DATO': 'Contenedor de aceite',
	'TIPO  SITUADO': 'Vía Pública',
	DISTRITO: 'San Blas - Canillejas',
	'DIRECCION COMPLETA': 'Calle Alcalá, 527 ',
	CLASE_VIAL: 'Calle',
	NOMBRE_VIAL: 'Alcalá',
	NUM: '527',
	'COORDENADA X': '447183,7',
	'COORDENADA Y': '4476794,1',
	LATITUD: 40.44,
	LONGITUD: -3.62,
	'DIRECCIÓN COMPLETA AMPLIADA': 'Calle Alcalá, 527 ',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	oil300196.mapRows(rows.map(raw => oil300196.rowSchema.parse(raw)))

describe('oil300196', () => {
	it('declares the stable download URL and windows-1252', () => {
		expect(oil300196.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/300196-0-contenedor-aceitevegetal-usado/resource/300196-0-contenedor-aceitevegetal-usado-csv/download',
		)
		expect(oil300196.encoding).toBe('windows-1252')
	})

	it('decodes the accents of the reference file', async () => {
		const bytes = await Bun.file('fixtures/300196/reference.csv').bytes()
		const { records } = parseCsv(
			decodeText(bytes, oil300196.encoding),
			oil300196,
		)
		const districts = new Set(records.map(record => record.DISTRITO))
		expect(districts).toContain('Chamartín')
		expect(districts).toContain('Vicálvaro')
		expect(districts).toContain('Tetuán')
	})

	it('maps a row to an oil place with an id from its address', () => {
		const [{ place }] = mapRows([row()])
		expect(place).toEqual({
			type: 'Feature',
			id: '300196:CALLE-ALCALA-527:oil',
			geometry: { type: 'Point', coordinates: [-3.62, 40.44] },
			properties: {
				layer: 'recycling',
				category: 'oil',
				name: null,
				address: 'Calle Alcalá, 527',
				districtCode: '20',
				neighborhoodCode: null,
				source: '300196',
				attributes: { units: 1 },
			},
		})
	})

	it('builds one place from rows that repeat an address, whatever the order', () => {
		const rows = [
			row({ 'TIPO  SITUADO': 'Punto Limpio Fijo' }),
			row({ 'TIPO  SITUADO': 'Punto Limpio De Proximidad', LATITUD: 40.43 }),
		]
		const [mapped] = mapRows(rows)
		expect(mapped.rowPositions).toHaveLength(2)
		expect(mapped.place.properties.attributes).toEqual({ units: 2 })
		expect(mapped.place.geometry.coordinates).toEqual([-3.62, 40.43])
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})
})
