import { z } from 'zod'

type SortKey = readonly (number | string)[]

export const groupBy = <T>(items: readonly T[], keyOf: (item: T) => string) => {
	const groups = new Map<string, [T, ...T[]]>()
	for (const item of items) {
		const key = keyOf(item)
		const group = groups.get(key)
		if (group) group.push(item)
		else groups.set(key, [item])
	}
	return groups
}

// Code unit order, so the result never depends on the locale.
const compareKeys = (a: SortKey, b: SortKey) => {
	for (let index = 0; index < a.length; index++) {
		if (a[index] < b[index]) return -1
		if (a[index] > b[index]) return 1
	}
	return 0
}

// The item with the smallest key, whatever the order of the input.
export const firstBy = <T>(
	items: readonly [T, ...T[]],
	keyOf: (item: T) => SortKey,
) =>
	items.reduce((first, item) =>
		compareKeys(keyOf(item), keyOf(first)) < 0 ? item : first,
	)

// Id part for sources without an id: the address without accents, case,
// punctuation or extra spaces. Empty if the address has no letters or digits.
export const addressKey = (address: string) =>
	address
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toUpperCase()
		.replace(/[^A-Z0-9]+/g, '-')
		.replace(/^-|-$/g, '')

// Address column of a source whose ids come from the address.
export const keyedAddressSchema = z
	.string()
	.refine(address => addressKey(address) !== '', {
		message: 'Address without letters or digits',
	})
