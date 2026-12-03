import type { z } from 'zod'
import type { ManifestV1 } from '../validators/manifestValidators'

export type ManifestParseResult =
	| { status: 'valid'; manifest: ManifestV1 }
	| { status: 'future'; schemaVersion: number }
	| { status: 'invalid'; error: z.ZodError }
