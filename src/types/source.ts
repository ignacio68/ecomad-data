import type { z } from 'zod'
import type { Place } from '../../contracts/validators/placeValidators'

export type DecimalSeparator = ',' | '.'

// windows-1252 is what the Encoding standard decodes for the iso-8859-1 label.
export type SourceEncoding = 'utf-8' | 'windows-1252'

export interface MappedPlace {
	place: Place
	rowCount: number
}

export interface SourceDefinition<RowSchema extends z.ZodObject> {
	id: string
	datasetId: string
	resourceId: string
	format: 'csv'
	encoding: SourceEncoding
	delimiter: string
	decimalColumns: Partial<Record<keyof z.infer<RowSchema>, DecimalSeparator>>
	rowSchema: RowSchema
	mapRows: (rows: z.infer<RowSchema>[]) => MappedPlace[]
}

export interface Source {
	id: string
	datasetId: string
	resourceId: string
	format: 'csv'
	encoding: SourceEncoding
	delimiter: string
	decimalColumns: Readonly<Record<string, DecimalSeparator>>
	rowSchema: z.ZodObject
	downloadUrl: string
	resourceShowUrl: string
	mapRows: (rows: unknown[]) => MappedPlace[]
}
