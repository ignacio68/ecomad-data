export const PORTAL_ORIGIN = 'https://datos.madrid.es'
export const ALLOWED_HOSTS: ReadonlySet<string> = new Set([
	new URL(PORTAL_ORIGIN).hostname,
])
export const USER_AGENT = 'ecomad-data-pipeline'

export const DOWNLOAD_TIMEOUT_MS = 60_000
export const SOURCE_MAX_BYTES = 32 * 1024 * 1024
export const METADATA_MAX_BYTES = 1024 * 1024
export const MAX_ATTEMPTS = 3
export const MAX_REDIRECTS = 5
export const RETRY_DELAY_MS = 2_000

export const HTTP_OK_MIN = 200
export const HTTP_OK_MAX = 299
export const HTTP_REDIRECT_MIN = 300
export const HTTP_REDIRECT_MAX = 399
export const HTTP_NOT_FOUND = 404
export const HTTP_TOO_MANY_REQUESTS = 429
export const HTTP_SERVER_ERROR_MIN = 500

export const TIMEZONE_SUFFIX = /(Z|[+-]\d{2}:?\d{2})$/
