import { z } from 'zod'
import { CATEGORY_MAX_LENGTH, CATEGORY_PATTERN } from '../constants/category'
import {
	DESTINATIONS_MAX_COUNT,
	SYNONYMS_MAX_COUNT,
	WASTE_ITEM_ID_MAX_LENGTH,
	WASTE_ITEM_ID_PATTERN,
	WASTE_ITEMS_MAX_COUNT,
	WASTE_NAME_MAX_LENGTH,
} from '../constants/wasteGuide'

const wasteNameSchema = z.string().min(1).max(WASTE_NAME_MAX_LENGTH)

const wasteItemSchema = z.object({
	id: z.string().max(WASTE_ITEM_ID_MAX_LENGTH).regex(WASTE_ITEM_ID_PATTERN),
	name: wasteNameSchema,
	synonyms: z.array(wasteNameSchema).max(SYNONYMS_MAX_COUNT),
	destinations: z
		.array(z.string().max(CATEGORY_MAX_LENGTH).regex(CATEGORY_PATTERN))
		.min(1)
		.max(DESTINATIONS_MAX_COUNT),
})

export type WasteItem = z.infer<typeof wasteItemSchema>

const hasUniqueIds = (items: WasteItem[]) =>
	new Set(items.map(({ id }) => id)).size === items.length

export const wasteGuideSchema = z.object({
	items: z
		.array(wasteItemSchema)
		.max(WASTE_ITEMS_MAX_COUNT)
		.refine(hasUniqueIds, { message: 'Repeated waste item id' }),
})

export type WasteGuide = z.infer<typeof wasteGuideSchema>
