import { describe, expect, it } from 'bun:test'
import type { Place } from '../contracts/validators/placeValidators'
import { checkCategories, maxDistanceM } from './quality'
import type { CategoryOptions } from './types/quality'

const NO_REFERENCE: CategoryOptions = {
	referenceCounts: new Map(),
	acceptDrop: new Set(),
}

const place = (
	id: string,
	{
		category = 'glass',
		coordinates = [-3.7038, 40.4168] as [number, number],
		address = 'CALLE MAYOR, 1' as string | null,
	} = {},
): Place => ({
	type: 'Feature',
	id,
	geometry: { type: 'Point', coordinates },
	properties: {
		layer: 'recycling',
		category,
		name: null,
		address,
		districtCode: null,
		neighborhoodCode: null,
		source: id.split(':')[0],
		attributes: {},
	},
})

// Ten places of one category at different coordinates.
const places = (count: number, category = 'glass') =>
	Array.from({ length: count }, (_, index) =>
		place(`test:${category}${index}`, {
			category,
			coordinates: [-3.7, 40.4 + index / 1000],
		}),
	)

const withReference = (
	counts: [string, number][],
	acceptDrop: string[] = [],
): CategoryOptions => ({
	referenceCounts: new Map(counts),
	acceptDrop: new Set(acceptDrop),
})

describe('maxDistanceM', () => {
	it('gives the largest distance between any two positions', () => {
		expect(
			Math.round(
				maxDistanceM([
					[-3.7038, 40.4168],
					[-3.7038, 40.4178],
					[-3.7038, 40.4158],
				]),
			),
		).toBe(222)
	})

	it('gives 0 for a single position', () => {
		expect(maxDistanceM([[-3.7038, 40.4168]])).toBe(0)
	})
})

describe('checkCategories', () => {
	it('checks each category on its own, in order', () => {
		const result = checkCategories(
			[...places(2, 'paper'), ...places(3, 'glass')],
			NO_REFERENCE,
		)
		expect(
			result.map(({ category, count, error }) => [category, count, error]),
		).toEqual([
			['glass', 3, null],
			['paper', 2, null],
		])
	})

	it('fails a category with a repeated id and keeps the others', () => {
		const result = checkCategories(
			[
				...places(2),
				place('test:glass0', { coordinates: [-3.71, 40.41] }),
				...places(2, 'paper'),
			],
			NO_REFERENCE,
		)
		expect(result.map(({ category, error }) => [category, error])).toEqual([
			['glass', '1 repeated ids (first: test:glass0)'],
			['paper', null],
		])
	})

	it('keeps the smallest id of exact duplicates and only counts the others', () => {
		const [glass] = checkCategories(
			[
				place('test:c'),
				place('test:b'),
				place('test:a', { address: 'CALLE MAYOR, 2' }),
				...places(1),
			],
			NO_REFERENCE,
		)
		expect(glass.error).toBeNull()
		expect(glass.duplicates).toBe(1)
		expect(glass.places.map(({ id }) => id)).toEqual([
			'test:a',
			'test:b',
			'test:glass0',
		])
	})

	it('keeps places of two sources with the same coordinates and address', () => {
		const [glass] = checkCategories(
			[place('test:a'), place('other:a')],
			NO_REFERENCE,
		)
		expect(glass.duplicates).toBe(0)
		expect(glass.places.map(({ id }) => id)).toEqual(['other:a', 'test:a'])
		expect(glass.warnings).toEqual(['other:a, test:a: same coordinates'])
	})

	it('gives the same places whatever the input order', () => {
		const input = [place('test:c'), place('other:b'), ...places(3)]
		expect(checkCategories(input.toReversed(), NO_REFERENCE)).toEqual(
			checkCategories(input, NO_REFERENCE),
		)
	})

	it('does not take places of other categories as duplicates', () => {
		const result = checkCategories(
			[place('test:a'), place('test:b', { category: 'paper' })],
			NO_REFERENCE,
		)
		expect(result.map(({ duplicates }) => duplicates)).toEqual([0, 0])
	})

	it('warns about distinct places at the same coordinates', () => {
		const [glass] = checkCategories(
			[
				place('test:b', { address: 'CALLE MAYOR, 2' }),
				place('test:a'),
				place('test:c', { address: null }),
				...places(1),
			],
			NO_REFERENCE,
		)
		expect(glass.error).toBeNull()
		expect(glass.warnings).toEqual(['test:a, test:b, test:c: same coordinates'])
	})

	it('fails the categories of a failed source, with places or without', () => {
		const result = checkCategories(
			[...places(2), ...places(2, 'paper')],
			NO_REFERENCE,
			new Map([
				['glass', ['300232']],
				['clothing', ['204410']],
			]),
		)
		expect(result.map(({ category, error }) => [category, error])).toEqual([
			['clothing', 'Failed sources: 204410; No places'],
			['glass', 'Failed sources: 300232'],
			['paper', null],
		])
	})

	describe('against a reference', () => {
		it.each([
			['no reference', [], 7, 'none', null],
			['the same count', [['glass', 10]], 10, 'ok', null],
			['a rise', [['glass', 5]], 10, 'ok', null],
			['a drop of 20 %', [['glass', 10]], 8, 'ok', null],
			[
				'a drop of 30 %',
				[['glass', 10]],
				7,
				'failed',
				'7 places against 10 in the reference, a drop of 30.0 % (more than 20 %)',
			],
		] as [
			string,
			[string, number][],
			number,
			string,
			string | null,
		][])('checks %s', (_, counts, count, dropCheck, error) => {
			const [glass] = checkCategories(places(count), withReference(counts))
			expect(glass).toMatchObject({
				count,
				referenceCount: counts[0]?.[1] ?? null,
				dropCheck,
				error,
			})
		})

		it('accepts a drop of the categories given', () => {
			const result = checkCategories(
				[...places(7), ...places(7, 'paper')],
				withReference(
					[
						['glass', 10],
						['paper', 10],
					],
					['glass'],
				),
			)
			expect(
				result.map(({ category, dropCheck, error }) => [
					category,
					dropCheck,
					error !== null,
				]),
			).toEqual([
				['glass', 'accepted', false],
				['paper', 'failed', true],
			])
		})

		it('fails an empty category even with a reference of 0', () => {
			const [oil] = checkCategories([], withReference([['oil', 0]], ['oil']))
			expect(oil).toMatchObject({
				count: 0,
				dropCheck: 'failed',
				error: 'No places against 0 in the reference',
			})
		})

		it('compares the places left after removing exact duplicates', () => {
			const [glass] = checkCategories(
				[...places(7), place('test:dup', { coordinates: [-3.7, 40.4] })],
				withReference([['glass', 10]]),
			)
			expect(glass).toMatchObject({
				count: 7,
				duplicates: 1,
				dropCheck: 'failed',
			})
		})

		it('fails a category of the reference with no places, also when accepted', () => {
			const result = checkCategories(
				places(3),
				withReference([['oil', 4]], ['oil']),
			)
			expect(
				result.map(({ category, count, error }) => [category, count, error]),
			).toEqual([
				['glass', 3, null],
				['oil', 0, 'No places against 4 in the reference'],
			])
		})
	})
})
