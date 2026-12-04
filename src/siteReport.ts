import { ISSUE_BODY_MAX_LENGTH } from './constants/site'
import { ELLIPSIS } from './constants/summary'
import { escapeText } from './summary'
import type { SiteBuild } from './types/site'

const bulletList = (title: string, items: string[]) =>
	items.length === 0 ? [] : [`## ${title}`, '', ...items, '']

export const formatSiteSummary = ({
	pipeline,
	manifest,
	keptCategories,
	files,
	siteBytes,
	errors,
}: SiteBuild) => {
	const published = new Map(manifest.datasets.map(d => [d.category, d]))
	const rows = pipeline.categories.map(({ category }) => {
		const dataset = published.get(category)
		const version = !dataset
			? 'not published'
			: keptCategories.includes(category)
				? 'previous'
				: 'new'
		return `| ${escapeText(category)} | ${version} | ${dataset?.count ?? '-'} | ${dataset?.bytes ?? '-'} | ${dataset ? escapeText(dataset.path) : '-'} |`
	})
	return [
		'## Publication',
		'',
		`Manifest generated at ${manifest.generatedAt}: ${manifest.datasets.length} categories, ${files.length} files, ${siteBytes} bytes in the site.`,
		'',
		'| Category | Version | Places | Bytes | Path |',
		'| --- | --- | --- | --- | --- |',
		...rows,
		'',
		...bulletList(
			'Publication errors',
			errors.map(error => `- ${escapeText(error)}`),
		),
	].join('\n')
}

// Cut at a line, so the markdown of the issue stays whole.
const limitLength = (lines: string[]) => {
	const kept: string[] = []
	let length = 0
	for (const line of lines) {
		length += line.length + 1
		if (length > ISSUE_BODY_MAX_LENGTH) return [...kept, ELLIPSIS]
		kept.push(line)
	}
	return kept
}

// Body of the issue with the datos label. Every text from a source, a
// header or an error is escaped and capped.
export const formatIssue = (
	build: SiteBuild | null,
	error: string | null,
): string => {
	const status = build
		? 'The site was built: the remote config and the categories that passed are published; a failed category keeps its previous version.'
		: 'The site was not built: nothing is published and the previous publication stays.'
	const sources = (build?.pipeline.reports ?? [])
		.filter(report => report.error !== null)
		.map(
			({ sourceId, error }) =>
				`- ${escapeText(sourceId)}: ${escapeText(error ?? '')}`,
		)
	const categories = (build?.pipeline.categories ?? [])
		.filter(category => category.error !== null)
		.map(({ category, error }) => {
			const kept = build?.keptCategories.includes(category)
				? 'keeps its previous version'
				: 'not published'
			return `- ${escapeText(category)} (${kept}): ${escapeText(error ?? '')}`
		})
	return limitLength([
		status,
		'',
		...(error === null ? [] : [`Error: ${escapeText(error)}`, '']),
		...bulletList('Failed sources', sources),
		...bulletList('Failed categories', categories),
		...bulletList(
			'Publication errors',
			(build?.errors ?? []).map(text => `- ${escapeText(text)}`),
		),
	]).join('\n')
}
