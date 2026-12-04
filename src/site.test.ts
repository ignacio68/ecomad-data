import { afterEach, describe, expect, it } from 'bun:test'
import {
	existsSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
	parseManifest,
	remoteConfigSchema,
} from '../contracts/validators/manifestValidators'
import { sha256Hex } from './download'
import { SiteError } from './errors'
import { directoryReader } from './publishedSite'
import { buildSite } from './site'
import { containers300276 } from './sources/containers300276'
import type { ReadSiteFile, SiteOptions } from './types/site'

const ROOT = join(import.meta.dir, '..')
const FIXTURES = join(ROOT, 'fixtures', '300276')
const CONFIG = JSON.parse(
	readFileSync(join(ROOT, 'config', 'remote.json'), 'utf-8'),
)
const T0 = new Date('2026-12-01T05:00:00.000Z')
const DAY_MS = 24 * 60 * 60 * 1000
const CATEGORIES = ['glass', 'organic', 'packaging', 'paper', 'rest']

const dirs: string[] = []
const tempDir = () => {
	const dir = mkdtempSync(join(tmpdir(), 'ecomad-site-test-'))
	dirs.push(dir)
	return dir
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true })
})

const fixture = (name: string) => readFileSync(join(FIXTURES, name))

// reference.csv without the PMB rows: packaging has no places.
const withoutPackaging = () =>
	new TextEncoder().encode(
		fixture('reference.csv')
			.toString()
			.split('\r\n')
			.filter(line => !line.includes(';PMB;'))
			.join('\r\n'),
	)

const nothingPublished: ReadSiteFile = async () => null

const build = (bytes: Uint8Array, options: Partial<SiteOptions> = {}) => {
	const siteDir = options.siteDir ?? join(tempDir(), 'site')
	return buildSite({
		siteDir,
		workDir: tempDir(),
		generatedAt: T0,
		config: CONFIG,
		readPublished: nothingPublished,
		sources: [containers300276],
		fetchSource: async () => ({
			httpStatus: 200,
			bytes,
			sha256: sha256Hex(bytes),
			sourceModifiedAt: '2026-10-16T10:22:45.000Z',
		}),
		acceptDrop: [],
		...options,
	}).then(result => ({ ...result, siteDir }))
}

const siteFiles = (siteDir: string) => readdirSync(join(siteDir, 'v1')).sort()

const readJson = (siteDir: string, name: string) =>
	JSON.parse(readFileSync(join(siteDir, 'v1', name), 'utf-8'))

const pathOf = (
	manifest: { datasets: { category: string; path: string }[] },
	category: string,
) => manifest.datasets.find(dataset => dataset.category === category)?.path

describe('buildSite', () => {
	it('publishes the manifest and one database per category the first time', async () => {
		const { siteDir, manifest, files, failed } = await build(
			fixture('reference.csv'),
		)
		expect(failed).toBe(false)
		const published = readJson(siteDir, 'manifest.json')
		expect(parseManifest(published)).toEqual({ status: 'valid', manifest })
		expect(manifest).toMatchObject({
			generatedAt: '2026-12-01T05:00:00.000Z',
			config: CONFIG,
		})
		expect(
			manifest.datasets.map(({ category, count }) => [category, count]),
		).toEqual([
			['glass', 13],
			['organic', 13],
			['packaging', 14],
			['paper', 13],
			['rest', 14],
		])
		for (const dataset of manifest.datasets) {
			const bytes = readFileSync(join(siteDir, dataset.path))
			expect(sha256Hex(bytes)).toBe(dataset.sha256)
			expect(bytes.byteLength).toBe(dataset.bytes)
			expect(dataset).toMatchObject({
				layer: 'recycling',
				sourceModifiedAt: '2026-10-16T10:22:45.000Z',
			})
		}
		expect(siteFiles(siteDir)).toEqual(
			[
				...manifest.datasets.map(({ path }) => path.slice(3)),
				'files.json',
				'manifest.json',
			].sort(),
		)
		expect(readJson(siteDir, 'files.json')).toEqual({ files })
		expect(files.map(({ lastListedAt }) => lastListedAt)).toEqual(
			CATEGORIES.map(() => T0.toISOString()),
		)
	})

	it('takes the run date when no source gives one', async () => {
		const bytes = fixture('reference.csv')
		const { manifest } = await build(bytes, {
			fetchSource: async () => ({
				httpStatus: null,
				bytes,
				sha256: sha256Hex(bytes),
				sourceModifiedAt: null,
			}),
		})
		expect(manifest.datasets[0].sourceModifiedAt).toBe(T0.toISOString())
	})

	it('keeps the previous entry and file of a category that fails', async () => {
		const first = await build(fixture('reference.csv'))
		const second = await build(withoutPackaging(), {
			generatedAt: new Date(T0.getTime() + DAY_MS),
			readPublished: directoryReader(first.siteDir),
		})
		expect(second.failed).toBe(true)
		expect(second.keptCategories).toEqual(['packaging'])
		const packaging = first.manifest.datasets.find(
			({ category }) => category === 'packaging',
		)
		expect(
			second.manifest.datasets.find(({ category }) => category === 'packaging'),
		).toEqual(packaging)
		expect(readFileSync(join(second.siteDir, packaging?.path ?? ''))).toEqual(
			readFileSync(join(first.siteDir, packaging?.path ?? '')),
		)
		expect(
			second.pipeline.categories.find(c => c.category === 'packaging')?.error,
		).toBe('No places against 14 in the reference')
	})

	it('keeps every category of a failed source', async () => {
		const first = await build(fixture('reference.csv'))
		const second = await build(fixture('broken-encoding.csv'), {
			readPublished: directoryReader(first.siteDir),
		})
		expect(second.failed).toBe(true)
		expect(second.keptCategories).toEqual(CATEGORIES)
		expect(second.manifest.datasets).toEqual(first.manifest.datasets)
	})

	it('never publishes a database left in the work folder by another run', async () => {
		const first = await build(fixture('reference.csv'))
		const workDir = tempDir()
		const stale = new TextEncoder().encode('stale database')
		writeFileSync(join(workDir, 'packaging.db'), stale)
		const second = await build(withoutPackaging(), {
			workDir,
			readPublished: directoryReader(first.siteDir),
		})
		const hashes = siteFiles(second.siteDir).map(name =>
			sha256Hex(readFileSync(join(second.siteDir, 'v1', name))),
		)
		expect(hashes).not.toContain(sha256Hex(stale))
		expect(pathOf(second.manifest, 'packaging')).toBe(
			pathOf(first.manifest, 'packaging'),
		)
	})

	it('keeps the files of earlier manifests for 7 days after they leave', async () => {
		const first = await build(fixture('reference.csv'))
		const oneDayLater = new Date(T0.getTime() + DAY_MS)
		const second = await build(fixture('broken-outside.csv'), {
			generatedAt: oneDayLater,
			readPublished: directoryReader(first.siteDir),
		})
		const oldPaper = pathOf(first.manifest, 'paper') ?? ''
		const newPaper = pathOf(second.manifest, 'paper') ?? ''
		expect(oldPaper).not.toBe(newPaper)
		expect(second.files.map(({ path }) => path)).toContain(oldPaper)
		expect(existsSync(join(second.siteDir, oldPaper))).toBe(true)

		const atAge = (ms: number) =>
			build(fixture('broken-outside.csv'), {
				generatedAt: new Date(oneDayLater.getTime() + ms),
				readPublished: directoryReader(second.siteDir),
			})
		const before = await atAge(7 * DAY_MS - 1)
		expect(before.files.map(({ path }) => path)).toContain(oldPaper)
		const after = await atAge(7 * DAY_MS)
		expect(after.files.map(({ path }) => path)).not.toContain(oldPaper)
		expect(existsSync(join(after.siteDir, oldPaper))).toBe(false)
		expect(after.failed).toBe(false)
	})

	it('reports an older file that cannot be kept and publishes the rest', async () => {
		const first = await build(fixture('reference.csv'))
		const second = await build(fixture('broken-outside.csv'), {
			generatedAt: new Date(T0.getTime() + DAY_MS),
			readPublished: directoryReader(first.siteDir),
		})
		const oldPaper = pathOf(first.manifest, 'paper') ?? ''
		writeFileSync(join(second.siteDir, oldPaper), 'changed')
		const third = await build(fixture('broken-outside.csv'), {
			generatedAt: new Date(T0.getTime() + 2 * DAY_MS),
			readPublished: directoryReader(second.siteDir),
		})
		expect(third.failed).toBe(true)
		expect(third.errors).toEqual([
			`Not kept, ${oldPaper}: bytes do not match the hash in the name`,
		])
		expect(third.files.map(({ path }) => path)).not.toContain(oldPaper)
	})

	it('stops when a file of the new manifest is not published', async () => {
		const first = await build(fixture('reference.csv'))
		const packaging = pathOf(first.manifest, 'packaging') ?? ''
		rmSync(join(first.siteDir, packaging))
		const error = await build(withoutPackaging(), {
			readPublished: directoryReader(first.siteDir),
		}).catch((caught: unknown) => caught)
		expect(error).toBeInstanceOf(SiteError)
		expect(error).toMatchObject({ message: `${packaging}: not published` })
		expect(
			(error as SiteError).pipeline?.categories.map(({ category }) => category),
		).toEqual(CATEGORIES)
	})

	it.each([
		[
			'the remote config',
			{ config: { ...CONFIG, minAppVersion: { ios: '1', android: '1.0.0' } } },
			'Remote config does not validate (minAppVersion.ios)',
		],
		[
			'the published manifest',
			{
				readPublished: (async path =>
					path === 'v1/manifest.json'
						? new TextEncoder().encode('{"schemaVersion":1}')
						: null) as ReadSiteFile,
			},
			'Reference manifest is not a valid manifest',
		],
		[
			'the published manifest JSON',
			{
				readPublished: (async path =>
					path === 'v1/manifest.json'
						? new TextEncoder().encode('{')
						: null) as ReadSiteFile,
			},
			'Published v1/manifest.json is not valid JSON',
		],
		[
			'the published files index',
			{
				readPublished: (async path =>
					path === 'v1/files.json'
						? new TextEncoder().encode('{"files":[{"path":"../x"}]}')
						: null) as ReadSiteFile,
			},
			'Published v1/files.json is not a valid index',
		],
	])('publishes nothing when %s does not validate', async (_, options, error) => {
		let fetched = false
		const siteDir = join(tempDir(), 'site')
		const bytes = fixture('reference.csv')
		await expect(
			buildSite({
				siteDir,
				workDir: tempDir(),
				generatedAt: T0,
				config: CONFIG,
				readPublished: nothingPublished,
				sources: [containers300276],
				fetchSource: async () => {
					fetched = true
					return {
						httpStatus: 200,
						bytes,
						sha256: sha256Hex(bytes),
						sourceModifiedAt: null,
					}
				},
				acceptDrop: [],
				...options,
			}),
		).rejects.toThrow(error)
		expect(fetched).toBe(false)
		expect(existsSync(siteDir)).toBe(false)
	})

	it('checks --accept-drop against the published manifest', async () => {
		const first = await build(fixture('reference.csv'))
		const second = await build(withoutPackaging(), {
			readPublished: directoryReader(first.siteDir),
			acceptDrop: ['glass'],
		})
		expect(second.keptCategories).toEqual(['packaging'])
		await expect(
			build(withoutPackaging(), {
				readPublished: directoryReader(first.siteDir),
				acceptDrop: ['glas'],
			}),
		).rejects.toThrow('--accept-drop glas: not in the reference')
	})

	it('never empties a folder that is not a site', async () => {
		const siteDir = tempDir()
		writeFileSync(join(siteDir, 'notes.txt'), 'keep')
		await expect(build(fixture('reference.csv'), { siteDir })).rejects.toThrow(
			'is not empty and is not a site folder',
		)
		expect(readFileSync(join(siteDir, 'notes.txt'), 'utf-8')).toBe('keep')
	})

	it('stops when the site is larger than the Pages limit', async () => {
		await expect(
			build(fixture('reference.csv'), { siteMaxBytes: 1000 }),
		).rejects.toThrow('more than 1000')
	})
})

describe('config/remote.json', () => {
	it('validates against the remote config contract', () => {
		expect(remoteConfigSchema.safeParse(CONFIG).success).toBe(true)
	})
})
