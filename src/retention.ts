import type { ManifestV1 } from '../contracts/validators/manifestValidators'
import { RETENTION_MS } from './constants/site'
import type { PublishedFile, PublishedSite } from './types/site'

const byPath = (a: PublishedFile, b: PublishedFile) =>
	a.path < b.path ? -1 : a.path > b.path ? 1 : 0

// The files of the new manifest and those that were in a live manifest less
// than RETENTION_MS ago. The live manifest is replaced now, so its files
// were listed until now, however old its generatedAt.
export const retainedFiles = (
	previous: PublishedSite,
	manifest: ManifestV1,
	now: Date,
): PublishedFile[] => {
	const lastListedAt = new Map(
		previous.files.map(file => [file.path, file.lastListedAt]),
	)
	const listedNow = [
		...(previous.manifest?.datasets ?? []),
		...manifest.datasets,
	]
	for (const { path } of listedNow) lastListedAt.set(path, now.toISOString())
	return [...lastListedAt]
		.filter(
			([, listedAt]) =>
				now.getTime() - new Date(listedAt).getTime() < RETENTION_MS,
		)
		.map(([path, listedAt]) => ({ path, lastListedAt: listedAt }))
		.sort(byPath)
}
