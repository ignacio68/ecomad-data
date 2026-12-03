import { describe, expect, it } from 'bun:test'
import { type WasteGuide, wasteGuideSchema } from './wasteGuideValidators'

const validGuide = (): WasteGuide => ({
	items: [
		{
			id: 'pan',
			name: 'Sartén',
			synonyms: ['Cazo', 'Olla'],
			destinations: ['clean_point'],
		},
		{
			id: 'glass_bottle',
			name: 'Botella de vidrio',
			synonyms: [],
			destinations: ['glass'],
		},
	],
})

const withItem = (change: Record<string, unknown>) => {
	const [first, ...rest] = validGuide().items
	return { items: [{ ...first, ...change }, ...rest] }
}

describe('wasteGuideSchema', () => {
	it('accepts a valid guide', () => {
		expect(wasteGuideSchema.parse(validGuide())).toEqual(validGuide())
	})

	it('accepts unknown fields and destinations', () => {
		const guide = {
			...withItem({ destinations: ['repair_shop'], icon: 'pan' }),
			source: '300199',
		}
		expect(wasteGuideSchema.safeParse(guide).success).toBe(true)
	})

	it('rejects repeated ids', () => {
		const [first] = validGuide().items
		expect(
			wasteGuideSchema.safeParse({ items: [first, { ...first }] }).success,
		).toBe(false)
	})

	it.each([
		['an id with spaces', { id: 'frying pan' }],
		['a long id', { id: 'a'.repeat(65) }],
		['an empty name', { name: '' }],
		['a long name', { name: 'a'.repeat(121) }],
		['a long synonym', { synonyms: ['a'.repeat(121)] }],
		['an empty synonym', { synonyms: [''] }],
		['a long destination', { destinations: ['a'.repeat(33)] }],
		['too many synonyms', { synonyms: Array.from({ length: 31 }, () => 'a') }],
		['no destinations', { destinations: [] }],
		['an invalid destination', { destinations: ['Punto limpio'] }],
		[
			'too many destinations',
			{ destinations: Array.from({ length: 21 }, () => 'glass') },
		],
	])('rejects an item with %s', (_, change) => {
		expect(wasteGuideSchema.safeParse(withItem(change)).success).toBe(false)
	})

	it('rejects too many items', () => {
		const [first] = validGuide().items
		const items = Array.from({ length: 5001 }, (_, i) => ({
			...first,
			id: `item_${i}`,
		}))
		expect(wasteGuideSchema.safeParse({ items }).success).toBe(false)
	})

	it('rejects a bare array of items', () => {
		expect(wasteGuideSchema.safeParse(validGuide().items).success).toBe(false)
	})
})
