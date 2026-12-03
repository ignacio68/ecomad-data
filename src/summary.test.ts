import { describe, expect, it } from 'bun:test'
import { escapeText, formatSummary } from './summary'

describe('escapeText', () => {
	it('escapes markdown, HTML and line breaks', () => {
		expect(escapeText('<img src=x>|[a](b)\n**c**')).toBe(
			'&#60;img src=x&#62;&#124;&#91;a&#93;(b) &#42;&#42;c&#42;&#42;',
		)
	})
})

describe('formatSummary', () => {
	it('lists status, bytes, hash and rows of each source', () => {
		const summary = formatSummary({
			failed: true,
			databases: [
				{
					category: 'glass',
					path: 'out/glass.db',
					count: 2,
					bytes: 4096,
					sha256: 'f'.repeat(64),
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
			`| 300276 | ok | 200 | 10 | ${'a'.repeat(64)} | 2026-10-16T10:22:45.000Z | 3 | 0 | 2 | - |`,
		)
		expect(summary).toContain(
			'| other | failed | 403 | - | - | - | - | - | - | HTTP 403 |',
		)
		expect(summary).toContain(`| glass | 2 | 4096 | ${'f'.repeat(64)} |`)
	})

	it('lists the warnings of each source, escaped', () => {
		const summary = formatSummary({
			failed: false,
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
		const summary = formatSummary({ failed: false, databases: [], reports: [] })
		expect(summary).not.toContain('## Warnings')
	})
})
