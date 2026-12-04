import type { z } from 'zod'
import type { Position } from '../../contracts/types/place'
import type { Place } from '../../contracts/validators/placeValidators'

// 'either' accepts a comma or a point, for columns that mix both.
export type DecimalSeparator = ',' | '.' | 'either'

// windows-1252 is what the Encoding standard decodes for the iso-8859-1 label.
export type SourceEncoding = 'utf-8' | 'windows-1252'

export interface MappedPlace {
	place: Place
	// Position of each source row grouped in the place.
	rowPositions: Position[]
	// Something the place lacks without being invalid, for the run summary.
	warning?: string
}

interface SourceFormat<RowSchema extends z.ZodObject> {
	id: string
	datasetId: string
	format: 'csv'
	// Every category its places may have: if the source fails, they keep
	// their last publication.
	categories: readonly string[]
	encoding: SourceEncoding
	delimiter: string
	decimalColumns: Partial<Record<keyof z.infer<RowSchema>, DecimalSeparator>>
	rowSchema: RowSchema
	mapRows: (rows: z.infer<RowSchema>[]) => MappedPlace[]
}

export interface SourceDefinition<RowSchema extends z.ZodObject>
	extends SourceFormat<RowSchema> {
	resourceId: string
}

export interface BundledSourceDefinition<RowSchema extends z.ZodObject>
	extends SourceFormat<RowSchema> {
	bundledPath: string
}

interface SourceBase {
	id: string
	datasetId: string
	format: 'csv'
	categories: readonly string[]
	encoding: SourceEncoding
	delimiter: string
	decimalColumns: Readonly<Record<string, DecimalSeparator>>
	rowSchema: z.ZodObject
	mapRows: (rows: unknown[]) => MappedPlace[]
}

export interface DownloadedSource extends SourceBase {
	origin: 'download'
	resourceId: string
	downloadUrl: string
	resourceShowUrl: string
}

// A copy kept in the repo, for data the portal only links to elsewhere.
export interface BundledSource extends SourceBase {
	origin: 'bundled'
	bundledPath: string
}

export type Source = DownloadedSource | BundledSource
