import { z } from 'zod'

const WASTE_ITEM_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/
const CATEGORY_PATTERN = /^[a-z][a-z0-9_]*$/

const WASTE_ITEM_ID_MAX_LENGTH = 64
const WASTE_NAME_MAX_LENGTH = 120
const CATEGORY_MAX_LENGTH = 32
const SYNONYMS_MAX_COUNT = 30
const DESTINATIONS_MAX_COUNT = 20
const WASTE_ITEMS_MAX_COUNT = 5000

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
