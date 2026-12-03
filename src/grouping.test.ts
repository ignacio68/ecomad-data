import { describe, expect, it } from 'bun:test'
import { addressKey, firstBy, groupBy } from './grouping'

describe('groupBy', () => {
	it('groups the items by key, keeping their order inside each group', () => {
		const groups = groupBy(['a1', 'b1', 'a2'], item => item[0])
		expect([...groups]).toEqual([
			['a', ['a1', 'a2']],
			['b', ['b1']],
		])
	})
})

describe('firstBy', () => {
	interface Row {
		lat: number
		lng: number
		name: string
	}
	const rows: [Row, ...Row[]] = [
		{ lat: 40.42, lng: -3.7, name: 'b' },
		{ lat: 40.41, lng: -3.6, name: 'c' },
		{ lat: 40.41, lng: -3.7, name: 'a' },
	]
	const byPosition = ({ lat, lng }: Row) => [lat, lng]

	it('returns the item with the smallest key, field by field', () => {
		expect(firstBy(rows, byPosition).name).toBe('a')
	})

	it('gives the same item whatever the input order', () => {
		const [last, ...others] = [...rows].reverse()
		expect(firstBy([last, ...others], byPosition)).toBe(
			firstBy(rows, byPosition),
		)
	})
})

describe('addressKey', () => {
	it.each([
		['CALLE DE PIO BAROJA, 8', 'CALLE-DE-PIO-BAROJA-8'],
		['Calle de Pío Baroja,  8 ', 'CALLE-DE-PIO-BAROJA-8'],
		['Paseo de la Chopera, 10', 'PASEO-DE-LA-CHOPERA-10'],
		['Calle Peña Grande, s/n', 'CALLE-PENA-GRANDE-S-N'],
		['Plaza Nº 1 (frente)', 'PLAZA-N-1-FRENTE'],
	])('turns %p into %p', (address, key) => {
		expect(addressKey(address)).toBe(key)
	})

	it('is empty for an address without letters or digits', () => {
		expect(addressKey(' - , ')).toBe('')
	})
})
