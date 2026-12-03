import type { z } from 'zod'
import { PORTAL_ORIGIN } from '../constants/download'
import type {
	BundledSource,
	BundledSourceDefinition,
	DecimalSeparator,
	DownloadedSource,
	SourceDefinition,
} from '../types/source'

const eraseRowType = <RowSchema extends z.ZodObject>(
	definition: SourceDefinition<RowSchema> | BundledSourceDefinition<RowSchema>,
) => ({
	decimalColumns: definition.decimalColumns as Record<string, DecimalSeparator>,
	// The pipeline only passes rows that rowSchema has already parsed.
	mapRows: (rows: unknown[]) =>
		definition.mapRows(rows as z.infer<RowSchema>[]),
})

export const defineSource = <RowSchema extends z.ZodObject>(
	definition: SourceDefinition<RowSchema>,
): DownloadedSource => ({
	...definition,
	...eraseRowType(definition),
	origin: 'download',
	downloadUrl: `${PORTAL_ORIGIN}/dataset/${definition.datasetId}/resource/${definition.resourceId}/download`,
	resourceShowUrl: `${PORTAL_ORIGIN}/api/3/action/resource_show?id=${encodeURIComponent(definition.resourceId)}`,
})

export const defineBundledSource = <RowSchema extends z.ZodObject>(
	definition: BundledSourceDefinition<RowSchema>,
): BundledSource => ({
	...definition,
	...eraseRowType(definition),
	origin: 'bundled',
})
