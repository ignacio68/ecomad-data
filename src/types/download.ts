export type Fetcher = (url: string, init: RequestInit) => Promise<Response>

export interface DownloadOptions {
	fetcher?: Fetcher
	sleep?: (ms: number) => Promise<void>
	maxBytes?: number
	timeoutMs?: number
	// Hosts the URL and every redirect may go to; the portal by default.
	allowedHosts?: ReadonlySet<string>
}

export interface Download {
	url: string
	status: number
	bytes: Uint8Array
	sha256: string
	lastModified: string | null
}
