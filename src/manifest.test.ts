import { describe, expect, it } from 'bun:test'
import type { ManifestV1 } from '../contracts/validators/manifestValidators'
import { buildManifest } from './manifest'
import type { PipelineResult } from './types/pipeline'

const GENERATED_AT = '2026-12-02T05:00:00.000Z'
const CONFIG: ManifestV1['config'] = {
	disabledLayers: [],
	notices: [],
	minAppVersion: { ios: '1.0.0', android: '1.0.0' },
	endOfLife: false,
}

const category = (name: string, error: string | null = null) => ({
	category: name,
	count: 1,
	referenceCount: null,
	dropCheck: 'none' as const,
	duplicates: 0,
	warnings: [],
	error,
})

const database = (name: string, hash: string, modifiedAt: string | null) => ({
	category: name,
	layer: 'recycling',
	path: `/tmp/${name}.db`,
	count: 3,
	bytes: 8192,
	sha256: hash.repeat(64),
	sourceModifiedAt: modifiedAt,
})

const previousEntry = (name: string, hash: string) => ({
	layer: 'recycling',
	category: name,
	path: `v1/${name}.${hash.repeat(64)}.db`,
	sha256: hash.repeat(64),
	bytes: 4096,
	count: 2,
	sourceModifiedAt: '2026-11-01T00:00:00.000Z',
})

const pipeline: PipelineResult = {
	reports: [],
	categories: [
		category('battery', 'Failed sources: 900003'),
		category('clothing', 'No places'),
		category('glass'),
		category('paper'),
	],
	databases: [
		database('glass', 'a', '2026-11-30T09:39:17.000Z'),
		database('paper', 'b', null),
	],
	failed: true,
}

describe('buildManifest', () => {
	it('builds the entry of each category with a database of this run', () => {
		const { manifest, keptCategories } = buildManifest({
			generatedAt: GENERATED_AT,
			config: CONFIG,
			pipeline,
			previous: null,
		})
		expect(keptCategories).toEqual([])
		expect(manifest).toEqual({
			schemaVersion: 1,
			generatedAt: GENERATED_AT,
			config: CONFIG,
			datasets: [
				{
					layer: 'recycling',
					category: 'glass',
					path: `v1/glass.${'a'.repeat(64)}.db`,
					sha256: 'a'.repeat(64),
					bytes: 8192,
					count: 3,
					sourceModifiedAt: '2026-11-30T09:39:17.000Z',
				},
				{
					layer: 'recycling',
					category: 'paper',
					path: `v1/paper.${'b'.repeat(64)}.db`,
					sha256: 'b'.repeat(64),
					bytes: 8192,
					count: 3,
					sourceModifiedAt: GENERATED_AT,
				},
			],
		})
	})

	it('keeps the previous entry of a failed category, and only of those', () => {
		const previous: ManifestV1 = {
			schemaVersion: 1,
			generatedAt: '2026-12-01T05:00:00.000Z',
			datasets: [previousEntry('battery', 'c'), previousEntry('glass', 'd')],
			config: CONFIG,
		}
		const { manifest, keptCategories } = buildManifest({
			generatedAt: GENERATED_AT,
			config: CONFIG,
			pipeline,
			previous,
		})
		expect(keptCategories).toEqual(['battery'])
		expect(manifest.datasets.map(({ path }) => path)).toEqual([
			previousEntry('battery', 'c').path,
			`v1/glass.${'a'.repeat(64)}.db`,
			`v1/paper.${'b'.repeat(64)}.db`,
		])
	})

	it('throws if the result does not validate as a manifest', () => {
		expect(() =>
			buildManifest({
				generatedAt: 'yesterday',
				config: CONFIG,
				pipeline,
				previous: null,
			}),
		).toThrow()
	})
})
