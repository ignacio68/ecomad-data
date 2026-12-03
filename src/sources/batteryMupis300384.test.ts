import { describe, expect, it } from 'bun:test'
import { batteryMupis300384 } from './batteryMupis300384'

const row = (overrides: Record<string, unknown> = {}) => ({
	'CODIGO SOPORTE': '010158MPP',
	'TIPO SOPORTE': 'MUPI PILAS',
	'CODIGO J.M.': '7',
	DISTRITO: 'CHAMBERI',
	VIAL: 'PASEO',
	DIRECCION: 'SAN FRANCISCO DE SALES',
	NUMERO: '14',
	'COORD X UTM ETRS89': '440982.73',
	'COORD Y UTM ETRS89': '4474804.30',
	'FECHA PUESTA EN SERVICIO': '28/11/2016',
	LONGITUD: -3.6956915,
	LATITUD: 40.4348227,
	NOMBRE: 'PASEO SAN FRANCISCO DE SALES,14',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	batteryMupis300384.mapRows(
		rows.map(raw => batteryMupis300384.rowSchema.parse(raw)),
	)

describe('batteryMupis300384', () => {
	it('declares the stable download URL', () => {
		expect(batteryMupis300384.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/300384-0-mupi-pilas/resource/300384-0-mupi-pilas-csv/download',
		)
	})

	it('maps a row to a battery place with the support code as id', () => {
		const [{ place }] = mapRows([row()])
		expect(place).toEqual({
			type: 'Feature',
			id: '300384:010158MPP',
			geometry: { type: 'Point', coordinates: [-3.6956915, 40.4348227] },
			properties: {
				layer: 'recycling',
				category: 'battery',
				name: null,
				address: 'PASEO SAN FRANCISCO DE SALES,14',
				districtCode: '07',
				neighborhoodCode: null,
				source: '300384',
				attributes: { units: 1 },
			},
		})
	})

	it('rejects the empty row of the file', () => {
		const empty = Object.fromEntries(Object.keys(row()).map(key => [key, '']))
		expect(batteryMupis300384.rowSchema.safeParse(empty).success).toBe(false)
	})

	it('builds one place per repeated code, whatever the row order', () => {
		const rows = [row({ LONGITUD: -3.69 }), row({ LONGITUD: -3.7 })]
		const [mapped] = mapRows(rows)
		expect(mapped.rowPositions).toHaveLength(2)
		expect(mapped.place.properties.attributes).toEqual({ units: 2 })
		expect(mapped.place.geometry.coordinates).toEqual([-3.7, 40.4348227])
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})
})
