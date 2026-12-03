import { Database } from 'bun:sqlite'
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { placeRowSchema } from '../contracts/validators/placeValidators'
import { sha256Hex } from './download'
import { DownloadError } from './errors'
import { runPipeline } from './pipeline'
import { containers300276 } from './sources/containers300276'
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
