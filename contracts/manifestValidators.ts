import { z } from 'zod'

const MANIFEST_SCHEMA_VERSION = 1

const CATEGORY_PATTERN = /^[a-z][a-z0-9_]*$/
const SHA256_PATTERN = /^[0-9a-f]{64}$/
const DATASET_PATH_PATTERN = /^v1\/([a-z][a-z0-9_]*)\.([0-9a-f]{64})\.db$/
const WASTE_GUIDE_PATH_PATTERN = /^v1\/waste-guide\.([0-9a-f]{64})\.json$/
const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const LINK_PATTERN =
	/[a-z][a-z0-9+.-]*:\/\/|www\.|\b(?:mailto|tel|javascript):/i

const CATEGORY_MAX_LENGTH = 32
const PATH_MAX_LENGTH = 128
const DATASET_MAX_BYTES = 32 * 1024 * 1024
const DATASET_MAX_COUNT = 100_000
const WASTE_GUIDE_MAX_BYTES = 2 * 1024 * 1024
const DATASETS_MAX_COUNT = 64
const DISABLED_LAYERS_MAX_COUNT = 32
const NOTICES_MAX_COUNT = 10
const NOTICE_TEXT_MAX_LENGTH = 280

const categorySchema = z
	.string()
	.max(CATEGORY_MAX_LENGTH)
	.regex(CATEGORY_PATTERN)
const sha256Schema = z.string().regex(SHA256_PATTERN)
const dateTimeSchema = z.iso.datetime({ offset: true })
const semverSchema = z.string().regex(SEMVER_PATTERN)

const manifestEnvelopeSchema = z.object({
	schemaVersion: z.number().int().positive(),
})

const datasetSchema = z
	.object({
		layer: categorySchema,
		category: categorySchema,
		path: z.string().max(PATH_MAX_LENGTH).regex(DATASET_PATH_PATTERN),
		sha256: sha256Schema,
		bytes: z.number().int().positive().max(DATASET_MAX_BYTES),
		count: z.number().int().positive().max(DATASET_MAX_COUNT),
		sourceModifiedAt: dateTimeSchema,
	})
	.superRefine((dataset, context) => {
		const [, category, sha256] = DATASET_PATH_PATTERN.exec(dataset.path) ?? []
		if (category !== dataset.category) {
			context.addIssue({
				code: 'custom',
				message: 'Path category does not match the dataset category',
				path: ['path'],
			})
		}
		if (sha256 !== dataset.sha256) {
			context.addIssue({
				code: 'custom',
				message: 'Path hash does not match sha256',
				path: ['path'],
			})
		}
	})

const wasteGuideFileSchema = z
	.object({
		path: z.string().max(PATH_MAX_LENGTH).regex(WASTE_GUIDE_PATH_PATTERN),
		sha256: sha256Schema,
		bytes: z.number().int().positive().max(WASTE_GUIDE_MAX_BYTES),
	})
	.refine(
		file => WASTE_GUIDE_PATH_PATTERN.exec(file.path)?.[1] === file.sha256,
		{ message: 'Path hash does not match sha256', path: ['path'] },
	)

const noticeTextSchema = z
	.string()
	.min(1)
	.max(NOTICE_TEXT_MAX_LENGTH)
	.refine(text => !LINK_PATTERN.test(text), {
		message: 'Notices cannot contain links',
	})

// One text per app language (src/i18n/languages.ts).
const noticeSchema = z.object({
	text: z.object({ es: noticeTextSchema, en: noticeTextSchema }),
	level: z.enum(['info', 'warning', 'critical']),
	expiresAt: dateTimeSchema,
})

export const remoteConfigSchema = z.object({
	disabledLayers: z.array(categorySchema).max(DISABLED_LAYERS_MAX_COUNT),
	notices: z.array(noticeSchema).max(NOTICES_MAX_COUNT),
	minAppVersion: z.object({ ios: semverSchema, android: semverSchema }),
	endOfLife: z.boolean(),
})

export type RemoteConfig = z.infer<typeof remoteConfigSchema>

const hasUniqueCategories = (datasets: { category: string }[]) =>
	new Set(datasets.map(({ category }) => category)).size === datasets.length

export const manifestV1Schema = z.object({
	schemaVersion: z.literal(MANIFEST_SCHEMA_VERSION),
	generatedAt: dateTimeSchema,
	datasets: z
		.array(datasetSchema)
		.max(DATASETS_MAX_COUNT)
		.refine(hasUniqueCategories, { message: 'Repeated dataset category' }),
	wasteGuide: wasteGuideFileSchema,
	config: remoteConfigSchema,
})

export type ManifestV1 = z.infer<typeof manifestV1Schema>

export type ManifestParseResult =
	| { status: 'valid'; manifest: ManifestV1 }
	| { status: 'future'; schemaVersion: number }
	| { status: 'invalid'; error: z.ZodError }

export const parseManifest = (input: unknown): ManifestParseResult => {
	const envelope = manifestEnvelopeSchema.safeParse(input)
	if (!envelope.success) return { status: 'invalid', error: envelope.error }

	const { schemaVersion } = envelope.data
	if (schemaVersion > MANIFEST_SCHEMA_VERSION) {
		return { status: 'future', schemaVersion }
	}

	const manifest = manifestV1Schema.safeParse(input)
	return manifest.success
		? { status: 'valid', manifest: manifest.data }
		: { status: 'invalid', error: manifest.error }
}
