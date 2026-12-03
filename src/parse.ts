import { parse } from 'csv-parse/sync'
import { SourceError } from './errors.ts'
import type {
	DecimalSeparator,
	Source,
	SourceEncoding,
} from './sources/types.ts'

const DECIMAL_PATTERNS: Record<DecimalSeparator, RegExp> = {
	',': /^-?\d+(,\d+)?$/,
	'.': /^-?\d+(\.\d+)?$/,
}

export interface ParsedCsv {
	header: string[]
	records: Record<string, unknown>[]
}

// The BOM is dropped; any byte that does not decode cleanly fails the source.
export const decodeText = (bytes: Uint8Array, encoding: SourceEncoding) => {
	try {
		return new TextDecoder(encoding, { fatal: true }).decode(bytes)
	} catch {
		throw new SourceError(`Content is not valid ${encoding}`)
	}
}

// Unparseable values stay as text so the raw row schema rejects the row.
const toNumber = (value: string, separator: DecimalSeparator) =>
	DECIMAL_PATTERNS[separator].test(value)
		? Number(value.replace(',', '.'))
		: value

const checkHeader = (header: string[], expected: string[]) => {
	const missing = expected.filter(column => !header.includes(column))
	const unexpected = header.filter(column => !expected.includes(column))
	const duplicated = header.length !== new Set(header).size
	if (missing.length > 0 || unexpected.length > 0 || duplicated) {
		throw new SourceError(
			`Header does not match the raw row schema (missing: ${missing.join(', ') || 'none'}; unexpected: ${unexpected.join(', ') || 'none'}; duplicated columns: ${duplicated ? 'yes' : 'no'})`,
		)
	}
}

const parseCells = (text: string, delimiter: string): string[][] => {
	try {
		return parse(text, { delimiter, skip_empty_lines: true })
	} catch (error) {
		throw new SourceError(
			`CSV does not parse: ${error instanceof Error ? error.message : 'unknown error'}`,
		)
	}
}

export const parseCsv = (text: string, source: Source): ParsedCsv => {
	const [header, ...lines] = parseCells(text, source.delimiter)
	if (!header) throw new SourceError('CSV is empty')
	checkHeader(header, Object.keys(source.rowSchema.shape))
	const records = lines.map(cells =>
		Object.fromEntries(
			header.map((column, index) => {
				const value = cells[index] ?? ''
				const separator = source.decimalColumns[column]
				return [column, separator ? toNumber(value, separator) : value]
			}),
		),
	)
	return { header, records }
}
