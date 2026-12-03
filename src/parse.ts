import { parse } from 'csv-parse/sync'
import { ASCII_MAX, DECIMAL_PATTERNS } from './constants/pipeline'
import { SourceError } from './errors'
import type { ParsedCsv } from './types/pipeline'
import type { DecimalSeparator, Source, SourceEncoding } from './types/source'

const strictDecode = (bytes: Uint8Array, encoding: SourceEncoding) =>
	new TextDecoder(encoding, { fatal: true }).decode(bytes)

const isUtf8WithAccents = (bytes: Uint8Array) => {
	if (!bytes.some(byte => byte > ASCII_MAX)) return false
	try {
		strictDecode(bytes, 'utf-8')
		return true
	} catch {
		return false
	}
}

// The BOM is dropped; any byte that does not decode cleanly fails the source.
// Every byte decodes in windows-1252, so a UTF-8 file declared as
// windows-1252 is caught by decoding it as UTF-8: Spanish text in
// ISO-8859-1 practically never decodes as UTF-8.
export const decodeText = (bytes: Uint8Array, encoding: SourceEncoding) => {
	if (encoding === 'windows-1252' && isUtf8WithAccents(bytes)) {
		throw new SourceError(`Content is not valid ${encoding}: it is UTF-8`)
	}
	try {
		return strictDecode(bytes, encoding)
	} catch {
		throw new SourceError(`Content is not valid ${encoding}`)
	}
}

// Unparseable values stay as text so the raw row schema rejects the row.
const toNumber = (value: string, separator: DecimalSeparator) => {
	const text = value.trim()
	return DECIMAL_PATTERNS[separator].test(text)
		? Number(text.replace(',', '.'))
		: value
}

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
