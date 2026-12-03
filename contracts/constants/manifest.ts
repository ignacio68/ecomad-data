export const MANIFEST_SCHEMA_VERSION = 1

export const SHA256_PATTERN = /^[0-9a-f]{64}$/
export const DATASET_PATH_PATTERN =
	/^v1\/([a-z][a-z0-9_]*)\.([0-9a-f]{64})\.db$/
export const WASTE_GUIDE_PATH_PATTERN =
	/^v1\/waste-guide\.([0-9a-f]{64})\.json$/
export const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
export const LINK_PATTERN =
	/[a-z][a-z0-9+.-]*:\/\/|www\.|\b(?:mailto|tel|javascript):/i

export const PATH_MAX_LENGTH = 128
export const DATASET_MAX_BYTES = 32 * 1024 * 1024
export const DATASET_MAX_COUNT = 100_000
export const WASTE_GUIDE_MAX_BYTES = 2 * 1024 * 1024
export const DATASETS_MAX_COUNT = 64
export const DISABLED_LAYERS_MAX_COUNT = 32
export const NOTICES_MAX_COUNT = 10
export const NOTICE_TEXT_MAX_LENGTH = 280
