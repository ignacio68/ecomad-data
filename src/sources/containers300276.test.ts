import { describe, expect, it } from 'bun:test'
import { containers300276 } from './containers300276'

const row = (overrides: Record<string, unknown> = {}) => ({
	Orden: '1',
	'Tipo Contenedor': 'Vidrio',
	Modelo: 'V 3100 CS',
	Lote: '2',
	Distrito: 'VICALVARO',
	Barrio: 'EL CAÑAVERAL',
	Carga: 'Carga Superior',
	'Coordenda X': 453579.583,
	'Coordenada Y': 4472272.06,
	Latitud: 40.39976222,
	Longitud: -3.547023187,
	'Código Situado': 'CS_194_072',
	Dirección: 'CALLE FERENC PUSKAS, 219',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	containers300276.mapRows(
		rows.map(raw => containers300276.rowSchema.parse(raw)),
	)

describe('containers300276', () => {
	it('declares the stable download URL', () => {
		expect(containers300276.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/300276-0-contenedor-papel-carton-todos/resource/300276-0-contenedor-papel-carton-todos-csv/download',
		)
	})

	it.each([
		['Papel-Cartón', 'paper'],
		['PMB', 'packaging'],
		['Vidrio', 'glass'],
		['Orgánica', 'organic'],
		['Resto', 'rest'],
	])('maps %s to the %s category of the recycling layer', (type, category) => {
		const [{ place }] = mapRows([row({ 'Tipo Contenedor': type })])
		expect(place.properties).toMatchObject({ layer: 'recycling', category })
	})

	it('rejects an unknown container type in the raw row', () => {
		const parsed = containers300276.rowSchema.safeParse(
			row({ 'Tipo Contenedor': 'Aceite' }),
		)
		expect(parsed.success).toBe(false)
	})

	it('builds one place per Código Situado and type, with units', () => {
		const mapped = mapRows([
			row({ Orden: '1' }),
			row({ Orden: '2' }),
			row({ Orden: '3', 'Tipo Contenedor': 'Resto' }),
			row({ Orden: '4', 'Código Situado': 'CS_194_010' }),
		])
		expect(
			mapped.map(({ place, rowPositions }) => [
				place.id,
				place.properties.attributes,
				rowPositions.length,
			]),
		).toEqual([
			['300276:CS_194_072:glass', { units: 2 }, 2],
			['300276:CS_194_072:rest', { units: 1 }, 1],
			['300276:CS_194_010:glass', { units: 1 }, 1],
		])
	})

	it('keeps the id when Orden changes', () => {
		const [first] = mapRows([row({ Orden: '1' })])
		const [second] = mapRows([row({ Orden: '9000' })])
		expect(first.place.id).toBe(second.place.id)
		expect(first.place.id).not.toContain('9000')
	})

	it('maps the place fields', () => {
		const [{ place }] = mapRows([row()])
		expect(place).toEqual({
			type: 'Feature',
			id: '300276:CS_194_072:glass',
			geometry: { type: 'Point', coordinates: [-3.547023187, 40.39976222] },
			properties: {
				layer: 'recycling',
				category: 'glass',
				name: null,
				address: 'CALLE FERENC PUSKAS, 219',
				districtCode: '19',
				neighborhoodCode: '194',
				source: '300276',
				attributes: { units: 1 },
			},
		})
	})

	it('leaves an unknown district, its neighborhood and an empty address as null', () => {
		const [{ place }] = mapRows([row({ Distrito: 'OTRO', Dirección: ' ' })])
		expect(place.properties.districtCode).toBeNull()
		expect(place.properties.neighborhoodCode).toBeNull()
		expect(place.properties.address).toBeNull()
	})

	it('leaves an unknown neighborhood as null', () => {
		const [{ place }] = mapRows([row({ Barrio: 'OTRO' })])
		expect(place.properties.districtCode).toBe('19')
		expect(place.properties.neighborhoodCode).toBeNull()
	})

	describe('when the rows of a group have different coordinates', () => {
		const rows = [
			row({ Orden: '12', Latitud: 40.41, Longitud: -3.71, Dirección: 'B' }),
			row({ Orden: '7', Latitud: 40.42, Longitud: -3.72, Dirección: 'A' }),
			row({ Orden: '30', Latitud: 40.43, Longitud: -3.73, Dirección: 'C' }),
		]

		it('takes location and address from the row with the lowest Orden', () => {
			const [{ place, rowPositions }] = mapRows(rows)
			expect(place.geometry.coordinates).toEqual([-3.72, 40.42])
			expect(place.properties.address).toBe('A')
			expect(rowPositions).toHaveLength(3)
		})

		it('gives the same place whatever the row order', () => {
			expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
				mapRows(rows).map(({ place }) => place),
			)
		})
	})
})
