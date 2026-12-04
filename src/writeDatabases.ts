import { Database } from 'bun:sqlite'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import {
	type Place,
	type PlaceRow,
	placeRowSchema,
	placeToRow,
} from '../contracts/validators/placeValidators'
import type { WrittenDatabase } from './types/pipeline'

// One column per field of placeRowSchema, without indexes: the app copies
// the rows into its own database.
const SCHEMA = `
CREATE TABLE places (
	id TEXT PRIMARY KEY NOT NULL,
	layer TEXT NOT NULL,
	category TEXT NOT NULL,
	lng REAL NOT NULL,
	lat REAL NOT NULL,
	geometry TEXT,
	name TEXT,
	address TEXT,
	district_code TEXT,
	neighborhood_code TEXT,
	attributes TEXT NOT NULL
)
`

const INSERT = `
INSERT INTO places (id, layer, category, lng, lat, geometry, name, address,
	district_code, neighborhood_code, attributes)
VALUES ($id, $layer, $category, $lng, $lat, $geometry, $name, $address,
	$district_code, $neighborhood_code, $attributes)
`

// Code unit order, so the result never depends on the locale.
const byId = (a: PlaceRow, b: PlaceRow) =>
	a.id < b.id ? -1 : a.id > b.id ? 1 : 0

const groupByCategory = (places: readonly Place[]) => {
	const groups = new Map<string, PlaceRow[]>()
	for (const place of places) {
		const row = placeRowSchema.parse(placeToRow(place))
		const group = groups.get(row.category)
		if (group) group.push(row)
		else groups.set(row.category, [row])
	}
	return groups
}

const writeDatabase = (path: string, rows: PlaceRow[]) => {
	rmSync(path, { force: true })
	const db = new Database(path, { create: true, strict: true })
	try {
		db.run(SCHEMA)
		const insert = db.prepare(INSERT)
		db.transaction(() => {
			for (const row of rows) insert.run(row)
		})()
		db.run('VACUUM')
	} finally {
		db.close()
	}
}

export const writeCategoryDatabases = async (
	places: readonly Place[],
	outDir: string,
): Promise<WrittenDatabase[]> => {
	const databases: WrittenDatabase[] = []
	const groups = [...groupByCategory(places)].sort(([a], [b]) =>
		a < b ? -1 : 1,
	)
	for (const [category, rows] of groups) {
		const path = join(outDir, `${category}.db`)
		writeDatabase(path, rows.sort(byId))
		const bytes = await Bun.file(path).bytes()
		databases.push({
			category,
			// One layer per category: a category belongs to one layer.
			layer: rows[0].layer,
			path,
			count: rows.length,
			bytes: bytes.byteLength,
			sha256: new Bun.CryptoHasher('sha256').update(bytes).digest('hex'),
		})
	}
	return databases
}
