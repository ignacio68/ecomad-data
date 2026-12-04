import { describe, expect, it } from 'bun:test'
import type { ManifestV1 } from '../contracts/validators/manifestValidators'
import { formatIssue, formatSiteSummary } from './siteReport'
import type { SiteBuild } from './types/site'

const HASH = 'a'.repeat(64)

const manifest: ManifestV1 = {
	schemaVersion: 1,
	generatedAt: '2026-12-01T05:00:00.000Z',
	datasets: [
		{
			layer: 'recycling',
			category: 'glass',
			path: `v1/glass.${HASH}.db`,
			sha256: HASH,
			bytes: 4096,
			count: 13,
			sourceModifiedAt: '2026-10-16T10:22:45.000Z',
		},
	],
	config: {
		disabledLayers: [],
		notices: [],
		minAppVersion: { ios: '1.0.0', android: '1.0.0' },
		endOfLife: false,
	},
}

const category = (name: string, error: string | null) => ({
	category: name,
	count: 0,
	referenceCount: null,
	dropCheck: 'none' as const,
	duplicates: 0,
	warnings: [],
	error,
})

const failedBuild = (): SiteBuild => ({
	pipeline: {
		reports: [
			{
				sourceId: '300276',
				httpStatus: 200,
				bytes: 10,
				sha256: null,
				sourceModifiedAt: null,
				result: null,
				error: `Header does not match (unexpected: <script>[x](y)\n${'Z'.repeat(400)})`,
			},
			{
				sourceId: '300232',
				httpStatus: 200,
				bytes: 10,
				sha256: null,
				sourceModifiedAt: null,
				result: null,
				error: null,
			},
		],
		categories: [
			category('clothing', 'Failed sources: 204410'),
			category('glass', 'Failed sources: 300276'),
			category('paper', null),
		],
		databases: [],
		failed: true,
	},
	manifest,
	keptCategories: ['glass'],
	files: [],
	siteBytes: 4500,
	errors: ['Not kept, v1/paper.x.db: not published'],
	failed: true,
})

describe('formatIssue', () => {
	it('lists failed sources, categories and files, escaped and capped', () => {
		const body = formatIssue(failedBuild(), null)
		expect(body).toContain(
			'The site was built: the remote config and the categories that passed are published',
		)
		expect(body).toContain(
			'- 300276: Header does not match (unexpected: &#60;script&#62;&#91;x&#93;(y) ',
		)
		expect(body).not.toContain('<script>')
		expect(body).not.toContain('Z'.repeat(400))
		expect(body).toContain('…')
		expect(body).not.toContain('300232')
		expect(body).toContain('- clothing (not published): Failed sources: 204410')
		expect(body).toContain(
			'- glass (keeps its previous version): Failed sources: 300276',
		)
		expect(body).not.toContain('- paper')
		expect(body).toContain(
			'## Publication errors\n\n- Not kept, v1/paper.x.db: not published',
		)
	})

	it('says that nothing is published when the site was not built', () => {
		expect(
			formatIssue(null, 'Remote config does not validate (endOfLife)'),
		).toBe(
			[
				'The site was not built: nothing is published and the previous publication stays.',
				'',
				'Error: Remote config does not validate (endOfLife)',
				'',
			].join('\n'),
		)
	})

	it('lists the failures of the pipeline when the site was not built', () => {
		const body = formatIssue(
			null,
			'v1/glass.x.db: not published',
			failedBuild().pipeline,
		)
		expect(body).toContain('The site was not built')
		expect(body).toContain('- clothing (not published): Failed sources: 204410')
	})

	it('stays under the length GitHub takes for an issue', () => {
		const build = failedBuild()
		build.errors = Array.from({ length: 1000 }, () => 'x'.repeat(300))
		const body = formatIssue(build, null)
		expect(body.length).toBeLessThanOrEqual(60_000)
		expect(body.endsWith('\n…')).toBe(true)
	})
})

describe('formatSiteSummary', () => {
	it('tells which version of each category is published', () => {
		const summary = formatSiteSummary(failedBuild())
		expect(summary).toContain('| clothing | not published | - | - | - |')
		expect(summary).toContain(
			`| glass | previous | 13 | 4096 | v1/glass.${HASH}.db |`,
		)
		expect(summary).toContain('1 categories, 0 files, 4500 bytes in the site')
	})
})
