import { Database } from 'bun:sqlite'
import { afterEach, describe, expect, it } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
	type Place,
	placeRowSchema,
} from '../contracts/validators/placeValidators'
import { writeCategoryDatabases } from './writeDatabases'

const place = (code: string, category: string, lng: number): Place => ({
	type: 'Feature',
	id: `test:${code}:${category}`,
	geometry: { type: 'Point', coordinates: [lng, 40.4168] },
	properties: {
		layer: 'recycling',
		category,
		name: null,
		address: `CALLE ${code}`,
		districtCode: '01',
		neighborhoodCode: null,
		source: 'test',
		attributes: { units: 2 },
	},
})

const PLACES = [
	place('b', 'glass', -3.7),
	place('a', 'glass', -3.71),
	place('c', 'paper', -3.72),
	place('B', 'glass', -3.73),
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

const readRows = (path: string) => {
	const db = new Database(path, { readonly: true })
	try {
		return db.query('SELECT * FROM places').all()
	} finally {
		db.close()
	}
}

describe('writeCategoryDatabases', () => {
	it('writes one database per category, ordered by id', async () => {
		const databases = await writeCategoryDatabases(PLACES, tempDir())
		expect(databases.map(({ category, count }) => [category, count])).toEqual([
			['glass', 3],
			['paper', 1],
		])
		const [glass] = databases
		const rows = readRows(glass.path)
		expect(rows.map(row => placeRowSchema.parse(row).id)).toEqual([
			'test:B:glass',
			'test:a:glass',
			'test:b:glass',
		])
	})

	it('stores the row of the place contract', async () => {
		const [, paper] = await writeCategoryDatabases(PLACES, tempDir())
		expect(readRows(paper.path)).toEqual([
			{
				id: 'test:c:paper',
				layer: 'recycling',
				category: 'paper',
				lng: -3.72,
				lat: 40.4168,
				geometry: null,
				name: null,
				address: 'CALLE c',
				district_code: '01',
				neighborhood_code: null,
				attributes: '{"units":2}',
			},
		])
	})

	it('gives the same bytes for the same content in another order', async () => {
		const first = await writeCategoryDatabases(PLACES, tempDir())
		const second = await writeCategoryDatabases(
			[...PLACES].reverse(),
			tempDir(),
		)
		expect(second.map(({ sha256 }) => sha256)).toEqual(
			first.map(({ sha256 }) => sha256),
		)
		for (const [index, { path }] of first.entries()) {
			expect(await Bun.file(second[index].path).bytes()).toEqual(
				await Bun.file(path).bytes(),
			)
		}
	})

	it('replaces a database written before', async () => {
		const dir = tempDir()
		await writeCategoryDatabases(PLACES, dir)
		const [glass] = await writeCategoryDatabases([PLACES[0]], dir)
		expect(readRows(glass.path)).toHaveLength(1)
	})
})
