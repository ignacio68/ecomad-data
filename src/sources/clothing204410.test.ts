import { describe, expect, it } from 'bun:test'
import { clothing204410 } from './clothing204410'

const row = (overrides: Record<string, unknown> = {}) => ({
	TIPO_DATO: 'CONTENEDOR DE ROPA',
	LOTE: '01',
	COD_DIST: '10',
	DISTRITO: 'LATINA',
	COD_BARRIO: '107',
	BARRIO: 'AGUILAS',
	'DIRECCION COMPLETA': 'AVENIDA DE LAS ÁGUILAS, 2',
	VIA_CLASE: 'AVENIDA',
	VIA_PAR: 'DE LAS',
	VIA_NOMBRE: 'AGUILAS',
	TIPO_NUMERO: 'Número',
	NUMERO: '2',
	UTM_X: '434870,5',
	UTM_Y: '4470942,3',
	LATITUD: 40.38,
	LONGITUD: -3.77,
	'DIRECCIÓN COMPLETA AMPLIADA': 'AVENIDA DE LAS ÁGUILAS, 2 ',
	'MÁS INFORMACIÓN': 'Además se puede depositar ropa usada\n',
	...overrides,
})

const mapRows = (rows: Record<string, unknown>[]) =>
	clothing204410.mapRows(rows.map(raw => clothing204410.rowSchema.parse(raw)))

describe('clothing204410', () => {
	it('declares the stable download URL', () => {
		expect(clothing204410.downloadUrl).toBe(
			'https://datos.madrid.es/dataset/204410-0-contenedores-ropa/resource/204410-0-contenedores-ropa-csv/download',
		)
	})

	it('maps a row to a clothing place with an id from its address', () => {
		const [{ place, rowPositions }] = mapRows([row()])
		expect(rowPositions).toHaveLength(1)
		expect(place).toEqual({
			type: 'Feature',
			id: '204410:AVENIDA-DE-LAS-AGUILAS-2:clothing',
			geometry: { type: 'Point', coordinates: [-3.77, 40.38] },
			properties: {
				layer: 'recycling',
				category: 'clothing',
				name: null,
				address: 'AVENIDA DE LAS ÁGUILAS, 2',
				districtCode: '10',
				neighborhoodCode: '107',
				source: '204410',
				attributes: { units: 1 },
			},
		})
	})

	it('rejects a row whose address has no letters or digits', () => {
		const parsed = clothing204410.rowSchema.safeParse(
			row({ 'DIRECCION COMPLETA': ' , ' }),
		)
		expect(parsed.success).toBe(false)
	})

	it('leaves unknown area codes as null', () => {
		const [{ place }] = mapRows([row({ COD_DIST: '99', COD_BARRIO: '999' })])
		expect(place.properties.districtCode).toBeNull()
		expect(place.properties.neighborhoodCode).toBeNull()
	})

	describe('when several rows share an address', () => {
		const rows = [
			row({ LATITUD: 40.39, LONGITUD: -3.64 }),
			row({ LATITUD: 40.388, LONGITUD: -3.65 }),
			row({ LATITUD: 40.39, LONGITUD: -3.643 }),
			row({ 'DIRECCION COMPLETA': 'CALLE MAYOR, 1' }),
		]

		it('builds one place located by the lowest latitude and longitude', () => {
			const [shared, other] = mapRows(rows)
			expect(shared.rowPositions).toHaveLength(3)
			expect(shared.place.properties.attributes).toEqual({ units: 3 })
			expect(shared.place.geometry.coordinates).toEqual([-3.65, 40.388])
			expect(other.place.id).toBe('204410:CALLE-MAYOR-1:clothing')
		})

		it('gives the same places whatever the row order', () => {
			const byId = (mapped: ReturnType<typeof mapRows>) =>
				mapped
					.map(({ place }) => place)
					.toSorted((a, b) => (a.id < b.id ? -1 : 1))
			expect(byId(mapRows([...rows].reverse()))).toEqual(byId(mapRows(rows)))
		})
	})
})
