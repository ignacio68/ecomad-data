import { describe, expect, it } from 'bun:test'
import type { ManifestV1 } from '../contracts/validators/manifestValidators'
import { retainedFiles } from './retention'

const NOW = new Date('2026-12-10T05:00:00.000Z')
const hash = (character: string) => character.repeat(64)
const path = (category: string, character: string) =>
	`v1/${category}.${hash(character)}.db`

const manifest = (generatedAt: string, paths: string[]): ManifestV1 => ({
	schemaVersion: 1,
	generatedAt,
	datasets: paths.map(datasetPath => {
		const [, category, sha256] =
			/^v1\/([a-z_]+)\.([0-9a-f]{64})\.db$/.exec(datasetPath) ?? []
		return {
			layer: 'recycling',
			category,
			path: datasetPath,
			sha256,
			bytes: 1,
			count: 1,
			sourceModifiedAt: generatedAt,
		}
	}),
	config: {
		disabledLayers: [],
		notices: [],
		minAppVersion: { ios: '1.0.0', android: '1.0.0' },
		endOfLife: false,
	},
})

describe('retainedFiles', () => {
	it('keeps the new files and those of the live manifest, listed until now', () => {
		const live = manifest('2026-11-01T05:00:00.000Z', [path('glass', 'a')])
		const next = manifest(NOW.toISOString(), [path('glass', 'b')])
		expect(retainedFiles({ manifest: live, files: [] }, next, NOW)).toEqual([
			{ path: path('glass', 'a'), lastListedAt: NOW.toISOString() },
			{ path: path('glass', 'b'), lastListedAt: NOW.toISOString() },
		])
	})

	it('keeps an older file for less than 7 days after it was last listed', () => {
		const next = manifest(NOW.toISOString(), [path('glass', 'b')])
		const files = [
			{ path: path('glass', 'c'), lastListedAt: '2026-12-03T05:00:00.001Z' },
			{ path: path('glass', 'd'), lastListedAt: '2026-12-03T05:00:00.000Z' },
			{ path: path('paper', 'e'), lastListedAt: '2026-11-20T05:00:00.000Z' },
		]
		expect(
			retainedFiles({ manifest: null, files }, next, NOW).map(
				({ path }) => path,
			),
		).toEqual([path('glass', 'b'), path('glass', 'c')])
	})

	it('renews the date of an older file that is listed again', () => {
		const next = manifest(NOW.toISOString(), [path('glass', 'c')])
		const files = [
			{ path: path('glass', 'c'), lastListedAt: '2026-11-20T05:00:00.000Z' },
		]
		expect(retainedFiles({ manifest: null, files }, next, NOW)).toEqual([
			{ path: path('glass', 'c'), lastListedAt: NOW.toISOString() },
		])
	})
})
