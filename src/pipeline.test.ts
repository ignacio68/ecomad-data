import { Database } from 'bun:sqlite'
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { placeRowSchema } from '../contracts/validators/placeValidators'
import { sha256Hex } from './download'
import { DownloadError } from './errors'
import { runPipeline } from './pipeline'
import { referenceCounts } from './reference'
import { containers300276 } from './sources/containers300276'
import { glass300232 } from './sources/glass300232'
import { formatSummary } from './summary'
import type { FetchedSource } from './types/pipeline'

const FIXTURES = join(import.meta.dir, '..', 'fixtures', '300276')
const REFERENCE_ROWS = 120
const REFERENCE_PLACES_BY_CATEGORY = [
	['glass', 13],
	['organic', 13],
	['packaging', 14],
	['paper', 13],
	['rest', 14],
]

const dirs: string[] = []
const tempDir = () => {
	const dir = mkdtempSync(join(tmpdir(), 'ecomad-data-'))
	dirs.push(dir)
	return dir
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true })
})

const fromBytes = (bytes: Uint8Array) => async (): Promise<FetchedSource> => ({
	httpStatus: 200,
	bytes,
	sha256: sha256Hex(bytes),
	sourceModifiedAt: null,
})

const fixture = (name: string) => readFileSync(join(FIXTURES, name))

const run = (bytes: Uint8Array) =>
	runPipeline([containers300276], fromBytes(bytes), tempDir())

const placesByCategory = (databases: { category: string; count: number }[]) =>
	databases.map(({ category, count }) => [category, count])

// The places of reference.csv, except packaging: 20 instead of 14 (a drop
// of 30 %).
const referenceOptions = (acceptDrop: string[] = []) => ({
	referenceCounts: referenceCounts(
		JSON.parse(fixture('reference-manifest.json').toString()),
	),
	acceptDrop: new Set(acceptDrop),
})

const readRows = (path: string) => {
	const db = new Database(path, { readonly: true })
	try {
		return db.query('SELECT * FROM places ORDER BY rowid').all()
	} finally {
		db.close()
	}
}

// Reverses the data rows and keeps the BOM and the header first.
const reverseRows = (bytes: Uint8Array) => {
	const [header, ...rows] = new TextDecoder()
		.decode(bytes)
		.split('\r\n')
		.filter(line => line !== '')
	return new TextEncoder().encode(
		`﻿${[header, ...rows.reverse()].join('\r\n')}\r\n`,
	)
}

describe('pipeline with the 300276 reference file', () => {
	it('builds one valid database per category', async () => {
		const { reports, databases, failed } = await run(fixture('reference.csv'))
		expect(failed).toBe(false)
		expect(reports[0].result).toEqual({
			rowsRead: REFERENCE_ROWS,
			invalidRows: 0,
			invalidPlaceRows: 0,
			outsideRows: 0,
			discardedRows: 0,
			warnings: [],
		})
		expect(databases.map(({ category, count }) => [category, count])).toEqual(
			REFERENCE_PLACES_BY_CATEGORY,
		)
		let units = 0
		for (const { path, category } of databases) {
			const rows = readRows(path).map(row => placeRowSchema.parse(row))
			const ids = rows.map(({ id }) => id)
			expect(ids).toEqual(ids.toSorted())
			for (const row of rows) {
				expect(row.category).toBe(category)
				units += JSON.parse(row.attributes).units
			}
		}
		expect(units).toBe(REFERENCE_ROWS)
	})

	it('groups repeated containers of one Código Situado', async () => {
		const { databases } = await run(fixture('reference.csv'))
		const packaging = databases.find(db => db.category === 'packaging')
		const rows = readRows(packaging?.path ?? '').map(row =>
			placeRowSchema.parse(row),
		)
		expect(
			rows.find(({ id }) => id === '300276:CT_145_018:packaging'),
		).toMatchObject({
			attributes: '{"units":7}',
			district_code: '14',
		})
	})

	it('gives the same bytes with the rows in another order', async () => {
		const reference = fixture('reference.csv')
		const first = await run(reference)
		const second = await run(reverseRows(reference))
		expect(second.databases.map(({ sha256 }) => sha256)).toEqual(
			first.databases.map(({ sha256 }) => sha256),
		)
	})

	it.each([
		['broken-encoding.csv', 'Content is not valid utf-8'],
		['broken-column.csv', 'missing: Latitud; unexpected: Latitude'],
		['broken-invalid-rows.csv', '6 of 120 rows discarded, more than 2 %'],
	])('fails the source with %s', async (name, error) => {
		const { reports, databases, failed } = await run(fixture(name))
		expect(failed).toBe(true)
		expect(reports[0].error).toContain(error)
		expect(databases).toEqual([])
	})

	it('publishes addresses with the quotes escaped once', async () => {
		const { databases } = await run(fixture('reference.csv'))
		const paper = databases.find(db => db.category === 'paper')
		const rows = readRows(paper?.path ?? '').map(row =>
			placeRowSchema.parse(row),
		)
		expect(
			rows.find(({ id }) => id === '300276:CS_194_016:paper')?.address,
		).toBe('CALLE MARIO MORENO "CANTINFLAS", 42')
	})

	it('discards a place outside Madrid and counts its row', async () => {
		const { reports, databases, failed } = await run(
			fixture('broken-outside.csv'),
		)
		expect(failed).toBe(false)
		expect(reports[0].result).toMatchObject({
			outsideRows: 1,
			discardedRows: 1,
		})
		expect(placesByCategory(databases)).toEqual([
			['glass', 13],
			['organic', 13],
			['packaging', 14],
			['paper', 12],
			['rest', 14],
		])
	})

	it('keeps one place of an exact duplicate, without a discard', async () => {
		const { reports, categories, databases, failed } = await run(
			fixture('broken-duplicates.csv'),
		)
		expect(failed).toBe(false)
		expect(reports[0].result?.discardedRows).toBe(0)
		expect(
			categories.find(({ category }) => category === 'glass'),
		).toMatchObject({ count: 13, duplicates: 1, error: null })
		const glass = databases.find(db => db.category === 'glass')
		const ids = readRows(glass?.path ?? '').map(
			row => placeRowSchema.parse(row).id,
		)
		expect(ids).toContain('300276:CS_194_072:glass')
		expect(ids).not.toContain('300276:CS_999_999:glass')
	})

	it('fails every category when two sources give the same ids', async () => {
		const { categories, databases, failed } = await runPipeline(
			[containers300276, containers300276],
			fromBytes(fixture('reference.csv')),
			tempDir(),
		)
		expect(failed).toBe(true)
		expect(databases).toEqual([])
		expect(categories.find(({ category }) => category === 'glass')?.error).toBe(
			'13 repeated ids (first: 300276:CS_015_004:glass)',
		)
	})

	it('fails a category that drops 30 % and writes the others', async () => {
		const result = await runPipeline(
			[containers300276],
			fromBytes(fixture('reference.csv')),
			tempDir(),
			referenceOptions(),
		)
		expect(result.failed).toBe(true)
		expect(placesByCategory(result.databases)).toEqual([
			['glass', 13],
			['organic', 13],
			['paper', 13],
			['rest', 14],
		])
		expect(formatSummary(result)).toContain(
			'| packaging | failed | 14 | 20 | failed | 0 | 0 | 14 places against 20 in the reference, a drop of 30.0 % (more than 20 %) |',
		)
	})

	it('accepts the drop of a category given on purpose', async () => {
		const result = await runPipeline(
			[containers300276],
			fromBytes(fixture('reference.csv')),
			tempDir(),
			referenceOptions(['packaging']),
		)
		expect(result.failed).toBe(false)
		expect(placesByCategory(result.databases)).toEqual(
			REFERENCE_PLACES_BY_CATEGORY,
		)
		expect(formatSummary(result)).toContain(
			'| packaging | ok | 14 | 20 | accepted | 0 | 0 | - |',
		)
	})

	it('fails every category of a failed source, even with a reference', async () => {
		const result = await runPipeline(
			[containers300276],
			fromBytes(fixture('broken-encoding.csv')),
			tempDir(),
			referenceOptions(),
		)
		expect(result.databases).toEqual([])
		expect(
			result.categories.map(({ category, error }) => [
				category,
				error?.split(';')[0],
			]),
		).toEqual(
			['glass', 'organic', 'packaging', 'paper', 'rest'].map(category => [
				category,
				'Failed sources: 300276',
			]),
		)
	})

	it('gives each database its layer and the latest date of its sources', async () => {
		const dates: Record<string, string | null> = {
			'300276': '2026-10-16T10:22:45.000Z',
			'300232': '2026-11-30T09:39:17.000Z',
		}
		const bytes: Record<string, Uint8Array> = {
			'300276': fixture('reference.csv'),
			'300232': readFileSync(join(FIXTURES, '..', '300232', 'reference.csv')),
		}
		const { databases } = await runPipeline(
			[containers300276, glass300232],
			async source => ({
				...(await fromBytes(bytes[source.id])()),
				sourceModifiedAt: dates[source.id],
			}),
			tempDir(),
		)
		expect(
			databases.map(({ category, layer, sourceModifiedAt }) => [
				category,
				layer,
				sourceModifiedAt,
			]),
		).toEqual([
			['glass', 'recycling', '2026-11-30T09:39:17.000Z'],
			['organic', 'recycling', '2026-10-16T10:22:45.000Z'],
			['packaging', 'recycling', '2026-10-16T10:22:45.000Z'],
			['paper', 'recycling', '2026-10-16T10:22:45.000Z'],
			['rest', 'recycling', '2026-10-16T10:22:45.000Z'],
		])
	})

	it('reports the HTTP status of a failed download', async () => {
		const { reports, failed } = await runPipeline(
			[containers300276],
			async () => {
				throw new DownloadError('HTTP 403', 403)
			},
			tempDir(),
		)
		expect(failed).toBe(true)
		expect(reports[0]).toMatchObject({ httpStatus: 403, error: 'HTTP 403' })
	})
})
