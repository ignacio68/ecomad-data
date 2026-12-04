// GitHub Pages site of this repo, where the app reads the data.
export const PAGES_ORIGIN = 'https://ignacio68.github.io'
export const PAGES_BASE_URL = `${PAGES_ORIGIN}/ecomad-data/`
export const PAGES_HOSTS: ReadonlySet<string> = new Set([
	new URL(PAGES_ORIGIN).hostname,
])

// Folder of the v1 schema, as in DATASET_PATH_PATTERN of the contract.
export const SITE_VERSION_DIR = 'v1'
export const MANIFEST_PATH = `${SITE_VERSION_DIR}/manifest.json`
// Last time each published file was in the live manifest.
export const FILES_INDEX_PATH = `${SITE_VERSION_DIR}/files.json`
export const REMOTE_CONFIG_PATH = 'config/remote.json'

export const MANIFEST_MAX_BYTES = 1024 * 1024
export const FILES_INDEX_MAX_BYTES = 1024 * 1024
export const FILES_INDEX_MAX_COUNT = 5_000
// A file stays published this long after it leaves the live manifest.
export const RETENTION_MS = 7 * 24 * 60 * 60 * 1000
// GitHub Pages: a published site may be no larger than 1 GB.
export const SITE_MAX_BYTES = 1_000_000_000

export const HTTP_NOT_FOUND = 404

// GitHub refuses issue bodies over 65,536 characters.
export const ISSUE_BODY_MAX_LENGTH = 60_000
