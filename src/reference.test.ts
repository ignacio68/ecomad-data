import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkAcceptDrop, referenceCounts } from './reference'

const manifest = () =>
	JSON.parse(
		readFileSync(
			join(
				import.meta.dir,
				'..',
				'fixtures',
				'300276',
				'reference-manifest.json',
			),
			'utf-8',
		),
	)

describe('referenceCounts', () => {
	it('gives the places of each category of a manifest', () => {
		expect([...referenceCounts(manifest())]).toEqual([
			['glass', 13],
			['organic', 13],
			['packaging', 20],
			['paper', 13],
			['rest', 14],
		])
	})

	it('rejects a manifest that does not validate', () => {
		const broken = manifest()
		broken.datasets[0].count = -1
		expect(() => referenceCounts(broken)).toThrow(
			'Reference manifest is not a valid manifest',
		)
	})

	it('rejects a manifest of a newer schema', () => {
		expect(() => referenceCounts({ schemaVersion: 2 })).toThrow(
			'Reference manifest has schemaVersion 2, newer than this pipeline',
		)
	})
})

describe('checkAcceptDrop', () => {
	it('takes categories of the reference', () => {
		expect(() =>
			checkAcceptDrop(new Set(['glass']), new Map([['glass', 1]])),
		).not.toThrow()
	})

	it.each([
		['not in the reference', new Map([['glass', 1]])],
		['without a reference', new Map()],
	])('rejects a category %s', (_, counts) => {
		expect(() => checkAcceptDrop(new Set(['glas']), counts)).toThrow(
			'--accept-drop glas: not in the reference',
		)
	})
})
