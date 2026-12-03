import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { SourceError } from './errors.ts'
import { decodeText, parseCsv } from './parse.ts'
import { defineSource } from './sources/types.ts'

const BOM = [0xef, 0xbb, 0xbf]
const encode = (text: string) => new TextEncoder().encode(text)

const source = defineSource({
	id: 'test',
	datasetId: 'test-dataset',
	resourceId: 'test-resource',
	format: 'csv',
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: { Lat: ',', Lng: '.' },
	rowSchema: z.object({ Name: z.string(), Lat: z.number(), Lng: z.number() }),
	mapRows: () => [],
})

describe('decodeText', () => {
	it('decodes UTF-8 with and without BOM', () => {
		expect(decodeText(encode('Vía;ñ'), 'utf-8')).toBe('Vía;ñ')
		expect(
			decodeText(new Uint8Array([...BOM, ...encode('Vía')]), 'utf-8'),
		).toBe('Vía')
	})

	it('fails when the bytes are not valid UTF-8', () => {
		const latin1 = new Uint8Array([0x56, 0xed, 0x61])
		expect(() => decodeText(latin1, 'utf-8')).toThrow(SourceError)
	})

	it('decodes ISO-8859-1 sources declared as windows-1252', () => {
		expect(decodeText(new Uint8Array([0x56, 0xed, 0x61]), 'windows-1252')).toBe(
			'Vía',
		)
	})
})

describe('parseCsv', () => {
	it('parses the separator, quotes, multiline fields and decimals', () => {
		const text =
			'Name;Lat;Lng\r\n"Calle ""Mayor""; 1";40,41;-3.70\r\n"Line one\nline two";40;-3\r\n'
		expect(parseCsv(text, source).records).toEqual([
			{ Name: 'Calle "Mayor"; 1', Lat: 40.41, Lng: -3.7 },
			{ Name: 'Line one\nline two', Lat: 40, Lng: -3 },
		])
	})

	it('accepts the columns in another order', () => {
		expect(parseCsv('Lng;Name;Lat\n-3.7;A;40,4\n', source).records).toEqual([
			{ Name: 'A', Lat: 40.4, Lng: -3.7 },
		])
	})

	it('keeps a decimal with the wrong separator as text', () => {
		const [record] = parseCsv('Name;Lat;Lng\nA;40.41;-3,70\n', source).records
		expect(record).toEqual({ Name: 'A', Lat: '40.41', Lng: '-3,70' })
	})

	it.each([
		['a missing column', 'Name;Lat\nA;40\n'],
		['a renamed column', 'Name;Latitude;Lng\nA;40;-3\n'],
		['an extra column', 'Name;Lat;Lng;Extra\nA;40;-3;x\n'],
		['a duplicated column', 'Name;Lat;Lng;Lng\nA;40;-3;-3\n'],
		['no header', ''],
	])('fails with %s', (_, text) => {
		expect(() => parseCsv(text, source)).toThrow(SourceError)
	})

	it('fails when a row has a different number of fields', () => {
		expect(() => parseCsv('Name;Lat;Lng\nA;40\n', source)).toThrow(SourceError)
	})
})
