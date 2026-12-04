import {
	type ManifestV1,
	parseManifest,
} from '../contracts/validators/manifestValidators'

// A manifest used as the reference: the published one or --reference.
export const referenceManifest = (input: unknown): ManifestV1 => {
	const result = parseManifest(input)
	if (result.status === 'future') {
		throw new Error(
			`Reference manifest has schemaVersion ${result.schemaVersion}, newer than this pipeline`,
		)
	}
	if (result.status === 'invalid') {
		throw new Error('Reference manifest is not a valid manifest')
	}
	return result.manifest
}

export const countsOf = (manifest: ManifestV1) =>
	new Map(manifest.datasets.map(({ category, count }) => [category, count]))

// Places of each category in a manifest, the reference of the drop check.
export const referenceCounts = (input: unknown) =>
	countsOf(referenceManifest(input))

// A category accepted on purpose must be in the reference, so a typo fails.
export const checkAcceptDrop = (
	acceptDrop: ReadonlySet<string>,
	counts: ReadonlyMap<string, number>,
) => {
	for (const category of acceptDrop) {
		if (!counts.has(category)) {
			throw new Error(`--accept-drop ${category}: not in the reference`)
		}
	}
}
