import { LINE_BREAKS, MARKDOWN_SPECIAL } from './constants/summary'
import type { PipelineResult } from './types/pipeline'

// Text that may come from a CSV never reaches the summary unescaped.
export const escapeText = (text: string) =>
	text
		.replace(LINE_BREAKS, ' ')
		.replace(MARKDOWN_SPECIAL, character => `&#${character.charCodeAt(0)};`)

const cell = (value: string | number | null) =>
	value === null ? '-' : escapeText(String(value))

const warningLines = (reports: PipelineResult['reports']) => {
	const rows = reports.flatMap(({ sourceId, result }) =>
		(result?.warnings ?? []).map(
			warning => `| ${cell(sourceId)} | ${cell(warning)} |`,
		),
	)
	return rows.length === 0
		? []
		: ['## Warnings', '', '| Source | Warning |', '| --- | --- |', ...rows, '']
}

const categoryWarningLines = (categories: PipelineResult['categories']) => {
	const rows = categories.flatMap(({ category, warnings }) =>
		warnings.map(warning => `| ${cell(category)} | ${cell(warning)} |`),
	)
	return rows.length === 0
		? []
		: [
				'## Category warnings',
				'',
				'| Category | Warning |',
				'| --- | --- |',
				...rows,
				'',
			]
}

export const formatSummary = ({
	reports,
	categories,
	databases,
}: PipelineResult) => {
	const lines = [
		'## Sources',
		'',
		'| Source | Result | HTTP | Bytes | SHA-256 | Modified | Rows read | Discarded | Outside Madrid | Warnings | Error |',
		'| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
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
				cell(report.result?.outsideRows ?? null),
				cell(report.result?.warnings.length ?? null),
				cell(report.error),
				'',
			]
				.join(' | ')
				.trim(),
		),
		'',
		'## Quality by category',
		'',
		'| Category | Result | Places | Reference | Drop check | Exact duplicates | Warnings | Error |',
		'| --- | --- | --- | --- | --- | --- | --- | --- |',
		...categories.map(category =>
			[
				'',
				cell(category.category),
				category.error === null ? 'ok' : 'failed',
				category.count,
				cell(category.referenceCount),
				category.dropCheck,
				category.duplicates,
				category.warnings.length,
				cell(category.error),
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
		...warningLines(reports),
		...categoryWarningLines(categories),
	]
	return lines.join('\n')
}
