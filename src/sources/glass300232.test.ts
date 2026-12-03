import { describe, expect, it } from 'bun:test'
import { glass300232 } from './glass300232'

const row = (overrides: Record<string, unknown> = {}) => ({
	'CODIGO CONTENEDOR': '020031CV',
	'CODIGO J.M.': '1',
	DISTRITO: 'CENTRO',
	VIAL: 'CALLE',
	DIRECCION: 'CAVA ALTA',
	NUMERO: '1',
	'COORD UTM ETRS89 X': '439938.39',
	'COORD UTM ETRS89 Y': '4473750.03',
	'FECHA PUESTA EN SERVICIO': '28-01-17',
	LONGITUD: -3.7079016,
	LATITUD: 40.4122042,
	NOMBRE: 'CALLE CAVA ALTA,1',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	glass300232.mapRows(rows.map(raw => glass300232.rowSchema.parse(raw)))

describe('glass300232', () => {
	it('declares the stable download URL', () => {
		expect(glass300232.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/300232-0-contenedores-vidrio-publicidad/resource/300232-2-contenedores-vidrio-publicidad-csv/download',
		)
	})

	it('maps a row to a glass place with the container code as id', () => {
		const [{ place }] = mapRows([row()])
		expect(place).toEqual({
			type: 'Feature',
			id: '300232:020031CV',
			geometry: { type: 'Point', coordinates: [-3.7079016, 40.4122042] },
			properties: {
				layer: 'recycling',
				category: 'glass',
				name: null,
				address: 'CALLE CAVA ALTA,1',
				districtCode: '01',
				neighborhoodCode: null,
				source: '300232',
				attributes: { units: 1 },
			},
		})
	})

	it.each([
		['an empty code', { 'CODIGO CONTENEDOR': '' }],
		['a code with a colon', { 'CODIGO CONTENEDOR': '02:1' }],
		['no coordinates', { LATITUD: '' }],
	])('rejects a row with %s', (_, overrides) => {
		expect(glass300232.rowSchema.safeParse(row(overrides)).success).toBe(false)
	})

	it('builds one place per repeated code, whatever the row order', () => {
		const rows = [
			row({ LATITUD: 40.42, NOMBRE: 'B' }),
			row({ LATITUD: 40.41, NOMBRE: 'A' }),
		]
		const [mapped] = mapRows(rows)
		expect(mapped.rowPositions).toHaveLength(2)
		expect(mapped.place.properties.attributes).toEqual({ units: 2 })
		expect(mapped.place.properties.address).toBe('A')
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})
})
