import type { z } from 'zod'
import { PORTAL_ORIGIN } from '../constants/download'
import type {
	DecimalSeparator,
	Source,
	SourceDefinition,
} from '../types/source'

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
