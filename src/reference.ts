import { parseManifest } from '../contracts/validators/manifestValidators'

// Places of each category in a manifest, the reference of the drop check.
export const referenceCounts = (input: unknown) => {
	const result = parseManifest(input)
	if (result.status === 'future') {
		throw new Error(
			`Reference manifest has schemaVersion ${result.schemaVersion}, newer than this pipeline`,
		)
	}
	if (result.status === 'invalid') {
		throw new Error('Reference manifest is not a valid manifest')
	}
	return new Map(
		result.manifest.datasets.map(({ category, count }) => [category, count]),
	)
}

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
