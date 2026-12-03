import type { PipelineResult } from './pipeline.ts'

const MARKDOWN_SPECIAL = /[\\`*_{}[\]<>#+!|~&]/g
const LINE_BREAKS = /[\r\n]+/g

// Text that may come from a CSV never reaches the summary unescaped.
export const escapeText = (text: string) =>
	text
		.replace(LINE_BREAKS, ' ')
		.replace(MARKDOWN_SPECIAL, character => `&#${character.charCodeAt(0)};`)

const cell = (value: string | number | null) =>
	value === null ? '-' : escapeText(String(value))

export const formatSummary = ({ reports, databases }: PipelineResult) => {
	const lines = [
		'## Sources',
		'',
		'| Source | Result | HTTP | Bytes | SHA-256 | Modified | Rows read | Discarded | Error |',
		'| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
		...reports.map(report =>
			[
				'',
				cell(report.sourceId),
				report.error === null ? 'ok' : 'failed',
				cell(report.httpStatus),
				cell(report.bytes),
				cell(report.sha256),
				cell(report.sourceModifiedAt),
				cell(report.result?.rowsRead ?? null),
				cell(report.result?.discardedRows ?? null),
				cell(report.error),
				'',
			]
				.join(' | ')
				.trim(),
		),
		'',
		'## Places by category',
		'',
		'| Category | Places | Bytes | SHA-256 |',
		'| --- | --- | --- | --- |',
		...databases.map(
			({ category, count, bytes, sha256 }) =>
				`| ${cell(category)} | ${count} | ${bytes} | ${sha256} |`,
		),
		'',
	]
	return lines.join('\n')
}
