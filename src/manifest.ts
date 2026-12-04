import { MANIFEST_SCHEMA_VERSION } from '../contracts/constants/manifest'
import {
	type ManifestV1,
	manifestV1Schema,
	type RemoteConfig,
} from '../contracts/validators/manifestValidators'
import { SITE_VERSION_DIR } from './constants/site'
import type { PipelineResult } from './types/pipeline'

export const datasetPath = (category: string, sha256: string) =>
	`${SITE_VERSION_DIR}/${category}.${sha256}.db`

interface ManifestInput {
	generatedAt: string
	config: RemoteConfig
	pipeline: PipelineResult
	previous: ManifestV1 | null
}

// A category without a database this run (failed) keeps its previous entry,
// if it has one. Without a source date (copies in the repo, local files),
// sourceModifiedAt is the run's date.
export const buildManifest = ({
	generatedAt,
	config,
	pipeline,
	previous,
}: ManifestInput) => {
	const written = new Map(pipeline.databases.map(db => [db.category, db]))
	const previousEntries = new Map(
		(previous?.datasets ?? []).map(dataset => [dataset.category, dataset]),
	)
	const categories = [
		...new Set([
			...pipeline.categories.map(({ category }) => category),
			...previousEntries.keys(),
		]),
	].sort()
	const datasets: ManifestV1['datasets'] = []
	const keptCategories: string[] = []
	for (const category of categories) {
		const database = written.get(category)
		const previousEntry = previousEntries.get(category)
		if (database) {
			datasets.push({
				layer: database.layer,
				category,
				path: datasetPath(category, database.sha256),
				sha256: database.sha256,
				bytes: database.bytes,
				count: database.count,
				sourceModifiedAt: database.sourceModifiedAt ?? generatedAt,
			})
		} else if (previousEntry) {
			datasets.push(previousEntry)
			keptCategories.push(category)
		}
	}
	const manifest = manifestV1Schema.parse({
		schemaVersion: MANIFEST_SCHEMA_VERSION,
		generatedAt,
		datasets,
		config,
	})
	return { manifest, keptCategories }
}
