import { describe, expect, it } from 'bun:test'
import { escapeText, formatSummary } from './summary'

describe('escapeText', () => {
	it('escapes markdown, HTML and line breaks', () => {
		expect(escapeText('<img src=x>|[a](b)\n**c**')).toBe(
			'&#60;img src=x&#62;&#124;&#91;a&#93;(b) &#42;&#42;c&#42;&#42;',
		)
	})

	it('escapes @ so an issue never mentions an account', () => {
		expect(escapeText('@team')).toBe('&#64;team')
	})

	it('cuts a long text, such as a header error, at 300 characters', () => {
		const header = `missing: ${'Columna'.repeat(100)}`
		const escaped = escapeText(header)
		expect(escaped).toBe(`${header.slice(0, 300)}…`)
		expect(escapeText('é'.repeat(300))).toBe('é'.repeat(300))
	})
})

describe('formatSummary', () => {
	it('lists status, bytes, hash and rows of each source', () => {
		const summary = formatSummary({
			failed: true,
			categories: [],
			databases: [
				{
					category: 'glass',
					layer: 'recycling',
					path: 'out/glass.db',
					count: 2,
					bytes: 4096,
					sha256: 'f'.repeat(64),
					sourceModifiedAt: null,
				},
			],
			reports: [
				{
					sourceId: '300276',
					httpStatus: 200,
					bytes: 10,
					sha256: 'a'.repeat(64),
					sourceModifiedAt: '2026-10-16T10:22:45.000Z',
					result: {
						rowsRead: 3,
						invalidRows: 0,
						invalidPlaceRows: 0,
						outsideRows: 0,
						discardedRows: 0,
						warnings: ['300276:a: Opening hours unknown', '300276:<b>: x|y'],
					},
					error: null,
				},
				{
					sourceId: 'other',
					httpStatus: 403,
					bytes: null,
					sha256: null,
					sourceModifiedAt: null,
					result: null,
					error: 'HTTP 403',
				},
			],
		})
		expect(summary).toContain(
			`| 300276 | ok | 200 | 10 | ${'a'.repeat(64)} | 2026-10-16T10:22:45.000Z | 3 | 0 | 0 | 2 | - |`,
		)
		expect(summary).toContain(
			'| other | failed | 403 | - | - | - | - | - | - | - | HTTP 403 |',
		)
		expect(summary).toContain(`| glass | 2 | 4096 | ${'f'.repeat(64)} |`)
	})

	it('lists the warnings of each source, escaped', () => {
		const summary = formatSummary({
			failed: false,
			categories: [],
			databases: [],
			reports: [
				{
					sourceId: '300198',
					httpStatus: 200,
					bytes: 10,
					sha256: 'a'.repeat(64),
					sourceModifiedAt: null,
					result: {
						rowsRead: 3,
						invalidRows: 0,
						invalidPlaceRows: 0,
						outsideRows: 0,
						discardedRows: 0,
						warnings: ['300198:a: Opening hours unknown', '300198:b: <x>|y'],
					},
					error: null,
				},
			],
		})
		expect(summary).toContain(
			'## Warnings\n\n| Source | Warning |\n| --- | --- |\n| 300198 | 300198:a: Opening hours unknown |\n| 300198 | 300198:b: &#60;x&#62;&#124;y |\n',
		)
	})

	it('leaves the warnings out when there are none', () => {
		const summary = formatSummary({
			failed: false,
			categories: [],
			databases: [],
			reports: [],
		})
		expect(summary).not.toContain('## Warnings')
		expect(summary).not.toContain('## Category warnings')
	})

	it('lists the quality checks of each category', () => {
		const summary = formatSummary({
			failed: true,
			databases: [],
			reports: [],
			categories: [
				{
					category: 'glass',
					count: 7,
					referenceCount: null,
					dropCheck: 'none',
					duplicates: 1,
					warnings: [],
					error: null,
				},
				{
					category: 'oil',
					count: 70,
					referenceCount: 100,
					dropCheck: 'accepted',
					duplicates: 0,
					warnings: [],
					error: null,
				},
				{
					category: 'paper',
					count: 70,
					referenceCount: 100,
					dropCheck: 'failed',
					duplicates: 0,
					warnings: ['test:a, test:b: <x>|y'],
					error: '70 places against 100 in the reference <x>',
				},
			],
		})
		expect(summary).toContain('| glass | ok | 7 | - | none | 1 | 0 | - |')
		expect(summary).toContain('| oil | ok | 70 | 100 | accepted | 0 | 0 | - |')
		expect(summary).toContain(
			'| paper | failed | 70 | 100 | failed | 0 | 1 | 70 places against 100 in the reference &#60;x&#62; |',
		)
		expect(summary).toContain(
			'## Category warnings\n\n| Category | Warning |\n| --- | --- |\n| paper | test:a, test:b: &#60;x&#62;&#124;y |\n',
		)
	})
})
