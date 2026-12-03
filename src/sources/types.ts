import type { z } from 'zod'
import type { Place } from '../../contracts/placeValidators.ts'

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

const PORTAL_ORIGIN = 'https://datos.madrid.es'

export const defineSource = <RowSchema extends z.ZodObject>(
	definition: SourceDefinition<RowSchema>,
): Source => ({
	...definition,
	decimalColumns: definition.decimalColumns as Record<string, DecimalSeparator>,
	downloadUrl: `${PORTAL_ORIGIN}/dataset/${definition.datasetId}/resource/${definition.resourceId}/download`,
	resourceShowUrl: `${PORTAL_ORIGIN}/api/3/action/resource_show?id=${encodeURIComponent(definition.resourceId)}`,
	// The pipeline only passes rows that rowSchema has already parsed.
	mapRows: rows => definition.mapRows(rows as z.infer<RowSchema>[]),
})
