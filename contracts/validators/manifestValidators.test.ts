import { describe, expect, it } from 'bun:test'
import {
	type ManifestV1,
	manifestV1Schema,
	parseManifest,
	remoteConfigSchema,
} from './manifestValidators'

const GLASS_HASH = 'a'.repeat(64)
const GUIDE_HASH = 'b'.repeat(64)

const validDataset = () => ({
	layer: 'recycling',
	category: 'glass',
	path: `v1/glass.${GLASS_HASH}.db`,
	sha256: GLASS_HASH,
	bytes: 412345,
	count: 7850,
	sourceModifiedAt: '2026-11-28T00:00:00Z',
})

const validConfig = (): ManifestV1['config'] => ({
	disabledLayers: [],
	notices: [
		{
			text: {
				es: 'Datos de pilas en revisión',
				en: 'Battery data under review',
			},
			level: 'info',
			expiresAt: '2026-12-31T23:59:59+01:00',
		},
	],
	minAppVersion: { ios: '1.2.0', android: '1.2.0' },
	endOfLife: false,
})

const validManifest = (): ManifestV1 => ({
	schemaVersion: 1,
	generatedAt: '2026-12-01T05:12:00Z',
	datasets: [validDataset()],
	wasteGuide: {
		path: `v1/waste-guide.${GUIDE_HASH}.json`,
		sha256: GUIDE_HASH,
		bytes: 48210,
	},
	config: validConfig(),
})

const withDataset = (change: Record<string, unknown>) => ({
	...validManifest(),
	datasets: [{ ...validDataset(), ...change }],
})

const withConfig = (change: Record<string, unknown>) => ({
	...validManifest(),
	config: { ...validConfig(), ...change },
})

const withNotice = (change: Record<string, unknown>) =>
	withConfig({ notices: [{ ...validConfig().notices[0], ...change }] })

const withSpanishText = (es: string) =>
	withNotice({ text: { ...validConfig().notices[0].text, es } })

describe('parseManifest', () => {
	it('accepts a valid v1 manifest', () => {
		expect(parseManifest(validManifest())).toEqual({
			status: 'valid',
			manifest: validManifest(),
		})
	})

	it('accepts a v1 manifest without wasteGuide', () => {
		const { wasteGuide: _, ...manifest } = validManifest()
		expect(parseManifest(manifest)).toEqual({ status: 'valid', manifest })
	})

	it('accepts a v1 manifest with unknown fields, layers and categories', () => {
		const manifest = {
			...validManifest(),
			publishedBy: 'ecomad-data',
			datasets: [
				validDataset(),
				{
					...validDataset(),
					layer: 'bike_sharing',
					category: 'station',
					path: `v1/station.${GLASS_HASH}.db`,
					checksumAlgorithm: 'sha256',
				},
			],
			config: { ...validConfig(), banner: 'new' },
		}

		expect(parseManifest(manifest).status).toBe('valid')
	})

	it('recognises a schemaVersion 2 manifest as future, not broken', () => {
		expect(
			parseManifest({ schemaVersion: 2, datasets: 'a new shape' }),
		).toEqual({ status: 'future', schemaVersion: 2 })
	})

	it.each([
		['null', null],
		['an array', [validManifest()]],
		['no schemaVersion', { ...validManifest(), schemaVersion: undefined }],
		['a text schemaVersion', { ...validManifest(), schemaVersion: '1' }],
		['a decimal schemaVersion', { ...validManifest(), schemaVersion: 1.5 }],
		['schemaVersion 0', { ...validManifest(), schemaVersion: 0 }],
	])('rejects a manifest without a valid envelope: %s', (_, input) => {
		expect(parseManifest(input).status).toBe('invalid')
	})

	it('rejects a broken v1 manifest', () => {
		expect(parseManifest({ schemaVersion: 1 }).status).toBe('invalid')
	})
})

describe('manifestV1Schema', () => {
	it.each([
		['an invalid generatedAt', { generatedAt: '01/12/2026' }],
		['no datasets', { datasets: undefined }],
		['repeated categories', { datasets: [validDataset(), validDataset()] }],
		['a null wasteGuide', { wasteGuide: null }],
		[
			'a wasteGuide path with another hash',
			{
				wasteGuide: {
					...validManifest().wasteGuide,
					path: `v1/waste-guide.${GLASS_HASH}.json`,
				},
			},
		],
		[
			'a wasteGuide over the size limit',
			{ wasteGuide: { ...validManifest().wasteGuide, bytes: 3 * 1024 ** 2 } },
		],
		[
			'a wasteGuide path with another shape',
			{
				wasteGuide: {
					...validManifest().wasteGuide,
					path: `v1/guide.${GUIDE_HASH}.json`,
				},
			},
		],
		[
			'a wasteGuide with zero bytes',
			{ wasteGuide: { ...validManifest().wasteGuide, bytes: 0 } },
		],
		[
			'too many datasets',
			{
				datasets: Array.from({ length: 65 }, (_, i) => ({
					...validDataset(),
					category: `c${i}`,
					path: `v1/c${i}.${GLASS_HASH}.db`,
				})),
			},
		],
		['no config', { config: undefined }],
	])('rejects a manifest with %s', (_, change) => {
		expect(
			manifestV1Schema.safeParse({ ...validManifest(), ...change }).success,
		).toBe(false)
	})

	it.each([
		[
			'an absolute URL path',
			{ path: `https://cdn.example/v1/glass.${GLASS_HASH}.db` },
		],
		['a leading slash', { path: `/v1/glass.${GLASS_HASH}.db` }],
		['a parent directory', { path: `v1/../glass.${GLASS_HASH}.db` }],
		['a dotted category', { path: `v1/..glass.${GLASS_HASH}.db` }],
		['another version folder', { path: `v2/glass.${GLASS_HASH}.db` }],
		['another extension', { path: `v1/glass.${GLASS_HASH}.json` }],
		['a path for another category', { path: `v1/paper.${GLASS_HASH}.db` }],
		['a path with another hash', { path: `v1/glass.${'c'.repeat(64)}.db` }],
		['a short sha256', { sha256: 'a'.repeat(63) }],
		['an uppercase sha256', { sha256: 'A'.repeat(64) }],
		['zero bytes', { bytes: 0 }],
		['decimal bytes', { bytes: 10.5 }],
		['bytes over the limit', { bytes: 33 * 1024 ** 2 }],
		['a negative count', { count: -1 }],
		['a count over the limit', { count: 100_001 }],
		['an invalid sourceModifiedAt', { sourceModifiedAt: '2026-11-28' }],
		['an uppercase category', { category: 'Glass' }],
	])('rejects a dataset with %s', (_, change) => {
		expect(manifestV1Schema.safeParse(withDataset(change)).success).toBe(false)
	})
})

describe('remoteConfigSchema', () => {
	it('accepts a valid config', () => {
		expect(remoteConfigSchema.parse(validConfig())).toEqual(validConfig())
	})

	it.each([
		['an invalid disabled layer', { disabledLayers: ['Recycling'] }],
		[
			'too many disabled layers',
			{ disabledLayers: Array.from({ length: 33 }, (_, i) => `l${i}`) },
		],
		[
			'a version that is not semver',
			{ minAppVersion: { ios: '1.2', android: '1.2.0' } },
		],
		['no android version', { minAppVersion: { ios: '1.2.0' } }],
		['a text endOfLife', { endOfLife: 'true' }],
		[
			'too many notices',
			{ notices: Array.from({ length: 11 }, () => validConfig().notices[0]) },
		],
	])('rejects a config with %s', (_, change) => {
		expect(manifestV1Schema.safeParse(withConfig(change)).success).toBe(false)
	})

	it.each([
		['a single text for every language', { text: 'Datos en revisión' }],
		['no English text', { text: { es: 'Datos en revisión' } }],
		['an unknown level', { level: 'urgent' }],
		['no expiry', { expiresAt: undefined }],
		['an invalid expiry', { expiresAt: 'mañana' }],
	])('rejects a notice with %s', (_, change) => {
		expect(manifestV1Schema.safeParse(withNotice(change)).success).toBe(false)
	})

	it.each([
		['a long text', 'a'.repeat(281)],
		['an empty text', ''],
		['a link', 'Más información en https://ecomad.es'],
		['a link without scheme', 'Visita www.ecomad.es'],
		['an email link', 'Escribe a mailto:hola@ecomad.es'],
		['a phone link', 'Llama al tel:+34910000000'],
		['a script link', 'javascript:alert(1)'],
	])('rejects a notice text with %s', (_, text) => {
		expect(manifestV1Schema.safeParse(withSpanishText(text)).success).toBe(
			false,
		)
	})
})
