import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { defineBundledSource, defineSource } from './defineSource'

const format = {
	id: 'test',
	datasetId: 'test-dataset',
	format: 'csv',
	categories: ['glass'],
	encoding: 'utf-8',
	delimiter: ';',
	decimalColumns: {},
	rowSchema: z.object({ code: z.string() }),
	mapRows: () => [],
} as const

describe('defineSource', () => {
	it('builds the stable download and resource_show URLs', () => {
		const source = defineSource({ ...format, resourceId: 'test-resource' })
		expect(source).toMatchObject({
			origin: 'download',
			downloadUrl:
				'https://datos.madrid.es/dataset/test-dataset/resource/test-resource/download',
			resourceShowUrl:
				'https://datos.madrid.es/api/3/action/resource_show?id=test-resource',
		})
	})
})

describe('defineBundledSource', () => {
	it('keeps the path of the copy and has no download URL', () => {
		const source = defineBundledSource({
			...format,
			bundledPath: 'data/test/copy.csv',
		})
		expect(source.origin).toBe('bundled')
		expect(source.bundledPath).toBe('data/test/copy.csv')
		expect(source).not.toHaveProperty('downloadUrl')
	})
})
