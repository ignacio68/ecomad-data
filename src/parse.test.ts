import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { SourceError } from './errors'
import { decodeText, parseCsv } from './parse'
import { defineSource } from './sources/defineSource'

const BOM = [0xef, 0xbb, 0xbf]
const encode = (text: string) => new TextEncoder().encode(text)

const source = defineSource({
	id: 'test',
	datasetId: 'test-dataset',
	resourceId: 'test-resource',
	format: 'csv',
	categories: ['glass'],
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

	it('decodes ñ and the accents of district names as windows-1252', () => {
		const latin1 = new Uint8Array(
			[...'Chamartín;Vicálvaro;Tetuán;Peña'].map(char => char.charCodeAt(0)),
		)
		expect(decodeText(latin1, 'windows-1252')).toBe(
			'Chamartín;Vicálvaro;Tetuán;Peña',
		)
	})

	it('fails a windows-1252 source whose content is UTF-8', () => {
		expect(() => decodeText(encode('Chamartín'), 'windows-1252')).toThrow(
			'Content is not valid windows-1252: it is UTF-8',
		)
	})

	it('accepts an ASCII-only windows-1252 source', () => {
		expect(decodeText(encode('Calle Mayor'), 'windows-1252')).toBe(
			'Calle Mayor',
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

	it('ignores spaces around a decimal', () => {
		const [record] = parseCsv(
			'Name;Lat;Lng\nA; 40,41 ;-3.70 \n',
			source,
		).records
		expect(record).toEqual({ Name: 'A', Lat: 40.41, Lng: -3.7 })
	})

	describe('with a column that takes either separator', () => {
		const mixed = defineSource({
			...source,
			decimalColumns: { Lat: 'either', Lng: '.' },
		})

		it('reads a comma or a point in that column', () => {
			expect(
				parseCsv('Name;Lat;Lng\nA;40,41;-3.7\nB;40.42;-3.7\nC;40;-3\n', mixed)
					.records,
			).toEqual([
				{ Name: 'A', Lat: 40.41, Lng: -3.7 },
				{ Name: 'B', Lat: 40.42, Lng: -3.7 },
				{ Name: 'C', Lat: 40, Lng: -3 },
			])
		})

		it('keeps anything else in that column as text', () => {
			const records = parseCsv(
				'Name;Lat;Lng\nA;40,4.1;-3.7\nB;;-3.7\nC;4O,4;-3.7\n',
				mixed,
			).records
			expect(records.map(({ Lat }) => Lat)).toEqual(['40,4.1', '', '4O,4'])
		})

		it('keeps the other columns strict', () => {
			const [record] = parseCsv('Name;Lat;Lng\nA;40,41;-3,7\n', mixed).records
			expect(record).toEqual({ Name: 'A', Lat: 40.41, Lng: '-3,7' })
		})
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
