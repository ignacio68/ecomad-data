import { Database } from 'bun:sqlite'
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { placeRowSchema } from '../contracts/validators/placeValidators'
import { sha256Hex } from './download'
import { runPipeline } from './pipeline'
import { batteryMupis300384 } from './sources/batteryMupis300384'
import { batteryShelters900003 } from './sources/batteryShelters900003'
import { clothing204410 } from './sources/clothing204410'
import { fixedCleanPoints200284 } from './sources/fixedCleanPoints200284'
import { glass300232 } from './sources/glass300232'
import { mobile24hCleanPoints900026 } from './sources/mobile24hCleanPoints900026'
import { mobileCleanPoints300101 } from './sources/mobileCleanPoints300101'
import { oil300196 } from './sources/oil300196'
import { proximityCleanPoints300198 } from './sources/proximityCleanPoints300198'
import type { FetchedSource } from './types/pipeline'
import type { Source } from './types/source'

// End to end from fixtures/<id>/ for the sources of feature 1.3; 300276 is
// in pipeline.test.ts.
const CASES: {
	source: Source
	rows: number
	invalidRows: number
	category: string
	places: number
	encodingError: string
	column: [string, string]
	brokenRowsError: string
	warnings?: string[]
}[] = [
	{
		source: clothing204410,
		rows: 64,
		invalidRows: 0,
		category: 'clothing',
		places: 61,
		encodingError: 'Content is not valid utf-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '3 of 64 rows discarded, more than 2 %',
		warnings: [
			'204410:AVENIDA-DE-LA-ALBUFERA-250:clothing: 3 rows up to 644 m apart',
		],
	},
	{
		source: glass300232,
		rows: 190,
		invalidRows: 1,
		category: 'glass',
		places: 189,
		encodingError: 'Content is not valid utf-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '10 of 190 rows discarded, more than 2 %',
	},
	{
		source: oil300196,
		rows: 122,
		invalidRows: 0,
		category: 'oil',
		places: 120,
		encodingError: 'Content is not valid windows-1252: it is UTF-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '6 of 122 rows discarded, more than 2 %',
	},
	{
		source: batteryMupis300384,
		rows: 82,
		invalidRows: 1,
		category: 'battery',
		places: 81,
		encodingError: 'Content is not valid utf-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '5 of 82 rows discarded, more than 2 %',
	},
	{
		source: batteryShelters900003,
		rows: 62,
		invalidRows: 0,
		category: 'battery',
		places: 61,
		encodingError: 'Content is not valid utf-8',
		column: ['Latitud', 'Latitude'],
		brokenRowsError: '3 of 62 rows discarded, more than 2 %',
	},
	{
		source: fixedCleanPoints200284,
		rows: 16,
		invalidRows: 0,
		category: 'clean_point',
		places: 16,
		encodingError: 'Content is not valid windows-1252: it is UTF-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '2 of 16 rows discarded, more than 2 %',
	},
	{
		source: mobileCleanPoints300101,
		rows: 76,
		invalidRows: 0,
		category: 'clean_point',
		places: 76,
		encodingError: 'Content is not valid utf-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '3 of 76 rows discarded, more than 2 %',
	},
	{
		source: mobile24hCleanPoints900026,
		rows: 42,
		invalidRows: 0,
		category: 'clean_point',
		places: 42,
		encodingError: 'Content is not valid utf-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '2 of 42 rows discarded, more than 2 %',
	},
	{
		source: proximityCleanPoints300198,
		rows: 95,
		invalidRows: 0,
		category: 'clean_point',
		places: 95,
		encodingError: 'Content is not valid utf-8',
		column: ['LATITUD', 'LATITUDE'],
		brokenRowsError: '4 of 95 rows discarded, more than 2 %',
	},
]

const NEWLINE = 0x0a
const QUOTE = 0x22

const dirs: string[] = []
const tempDir = () => {
	const dir = mkdtempSync(join(tmpdir(), 'ecomad-data-'))
	dirs.push(dir)
	return dir
}

afterEach(() => {
	for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true })
})

const fixture = (source: Source, name: string) =>
	readFileSync(join(import.meta.dir, '..', 'fixtures', source.id, name))

const run = (source: Source, bytes: Uint8Array) =>
	runPipeline(
		[source],
		async (): Promise<FetchedSource> => ({
			httpStatus: 200,
			bytes,
			sha256: sha256Hex(bytes),
			sourceModifiedAt: null,
		}),
		tempDir(),
	)

const readRows = (path: string) => {
	const db = new Database(path, { readonly: true })
	try {
		return db
			.query('SELECT * FROM places ORDER BY rowid')
			.all()
			.map(row => placeRowSchema.parse(row))
	} finally {
		db.close()
	}
}

// Splits the bytes into records at line feeds outside quotes, which works in
// UTF-8 and windows-1252, and reverses the data records.
const reverseRows = (bytes: Uint8Array) => {
	const records: Uint8Array[] = []
	let start = 0
	let quoted = false
	bytes.forEach((byte, index) => {
		if (byte === QUOTE) quoted = !quoted
		else if (byte === NEWLINE && !quoted) {
			records.push(bytes.subarray(start, index + 1))
			start = index + 1
		}
	})
	if (start !== bytes.length) throw new Error('Last record without line feed')
	const [header, ...rows] = records
	return Buffer.concat([header, ...rows.reverse()])
}

describe.each(CASES)('pipeline with the $source.id reference file', ({
	source,
	rows,
	invalidRows,
	category,
	places,
	encodingError,
	column: [column, renamed],
	brokenRowsError,
	warnings = [],
}) => {
	it('builds valid places of its category, in order by id', async () => {
		const { reports, databases, failed } = await run(
			source,
			fixture(source, 'reference.csv'),
		)
		expect(failed).toBe(false)
		expect(reports[0].result).toEqual({
			rowsRead: rows,
			invalidRows,
			invalidPlaceRows: 0,
			outsideRows: 0,
			discardedRows: invalidRows,
			warnings,
		})
		expect(databases.map(db => [db.category, db.count])).toEqual([
			[category, places],
		])
		const placeRows = readRows(databases[0].path)
		const ids = placeRows.map(row => {
			expect(row.category).toBe(category)
			expect(row.id.startsWith(`${source.id}:`)).toBe(true)
			return row.id
		})
		expect(ids).toEqual(ids.toSorted())
		if (category !== 'clean_point') {
			const units = placeRows.map(row => JSON.parse(row.attributes).units)
			expect(units.reduce((sum, count) => sum + count, 0)).toBe(
				rows - invalidRows,
			)
		}
	})

	it('gives the same bytes with the rows in another order', async () => {
		const reference = fixture(source, 'reference.csv')
		const first = await run(source, reference)
		const second = await run(source, reverseRows(reference))
		expect(second.databases.map(({ sha256 }) => sha256)).toEqual(
			first.databases.map(({ sha256 }) => sha256),
		)
	})

	it.each([
		['broken-encoding.csv', encodingError],
		['broken-column.csv', `missing: ${column}; unexpected: ${renamed}`],
		['broken-invalid-rows.csv', brokenRowsError],
	])('fails the source with %s', async (name, error) => {
		const { reports, databases, failed } = await run(
			source,
			fixture(source, name),
		)
		expect(failed).toBe(true)
		expect(reports[0].error).toContain(error)
		expect(databases).toEqual([])
	})
})
