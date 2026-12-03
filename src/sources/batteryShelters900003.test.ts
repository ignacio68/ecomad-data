import { describe, expect, it } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { batteryShelters900003 } from './batteryShelters900003'

const row = (overrides: Record<string, unknown> = {}) => ({
	Parada: '2058',
	'nodo Inter Urbano': '',
	'TIPO MOBILIARIO (ACTUAL)': 'MARQUESINA MOD XXI 4-M STD',
	COD_DIS: '3',
	DISTRITO: 'RETIRO',
	DIRECCIÓN: 'CIUDAD DE BARCELONA',
	VIAL: 'AV',
	Nº: 'Nº 222',
	emplazamiento: 'ESQ C/ CERRO NEGRO (1ª MARQ)',
	sentido: 'AVD ALBUFERA',
	Direccion_completa: 'CIUDAD DE BARCELONA, AV Nº 222',
	'Coord ED50_X': '443245',
	'Coord ED50_Y': '4472425',
	'CONT PILAS': 'SI',
	'nº_linea EMT': 'REFUGIO',
	'X ETRS89 U.T.M.': '443135.52',
	'Y ETRS89 U.T.M.': '4472217.46',
	Longitud: -3.670085005,
	Latitud: 40.398622548,
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	batteryShelters900003.mapRows(
		rows.map(raw => batteryShelters900003.rowSchema.parse(raw)),
	)

describe('batteryShelters900003', () => {
	it('reads the copy kept in the repo instead of downloading', () => {
		expect(batteryShelters900003.origin).toBe('bundled')
		expect(
			existsSync(
				join(import.meta.dir, '..', '..', batteryShelters900003.bundledPath),
			),
		).toBe(true)
	})

	it('maps a row to a battery place with the stop as id', () => {
		const [{ place }] = mapRows([row()])
		expect(place).toEqual({
			type: 'Feature',
			id: '900003:2058',
			geometry: { type: 'Point', coordinates: [-3.670085005, 40.398622548] },
			properties: {
				layer: 'recycling',
				category: 'battery',
				name: null,
				address: 'CIUDAD DE BARCELONA, AV Nº 222',
				districtCode: '03',
				neighborhoodCode: null,
				source: '900003',
				attributes: { units: 1 },
			},
		})
	})

	it('rejects a shelter without a battery container', () => {
		expect(
			batteryShelters900003.rowSchema.safeParse(row({ 'CONT PILAS': 'NO' }))
				.success,
		).toBe(false)
	})

	it('builds one place for the two shelters of a stop, whatever the order', () => {
		const rows = [
			row({ Direccion_completa: 'CIUDAD DE BARCELONA, AV Nº 224' }),
			row(),
		]
		const [mapped] = mapRows(rows)
		expect(mapped.rowPositions).toHaveLength(2)
		expect(mapped.place.properties.attributes).toEqual({ units: 2 })
		expect(mapped.place.properties.address).toBe(
			'CIUDAD DE BARCELONA, AV Nº 222',
		)
		expect(mapRows([...rows].reverse()).map(({ place }) => place)).toEqual(
			mapRows(rows).map(({ place }) => place),
		)
	})
})
