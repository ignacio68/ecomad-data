import { describe, expect, it } from 'bun:test'
import {
	districtCodeOf,
	districtCodeOfNumber,
	neighborhoodCodeOf,
	neighborhoodCodeOfNumber,
} from './madridAreas'

describe('districtCodeOf', () => {
	it('finds a district with or without accents', () => {
		expect(districtCodeOf('CHAMARTIN')).toBe('05')
		expect(districtCodeOf(' Chamartín ')).toBe('05')
	})

	it('ignores spaces around hyphens', () => {
		expect(districtCodeOf('San Blas - Canillejas')).toBe('20')
		expect(districtCodeOf('FUENCARRAL-EL PARDO')).toBe('08')
	})

	it('is null for an unknown district', () => {
		expect(districtCodeOf('OTRO')).toBeNull()
	})
})

describe('districtCodeOfNumber', () => {
	it('finds a district number with or without the leading zero', () => {
		expect(districtCodeOfNumber('5')).toBe('05')
		expect(districtCodeOfNumber('05')).toBe('05')
		expect(districtCodeOfNumber('21')).toBe('21')
	})

	it.each(['', '0', '22', '005', 'x'])('is null for %p', value => {
		expect(districtCodeOfNumber(value)).toBeNull()
	})
})

describe('neighborhoodCodeOfNumber', () => {
	it('finds an official neighborhood code', () => {
		expect(neighborhoodCodeOfNumber('086')).toBe('086')
		expect(neighborhoodCodeOfNumber('194')).toBe('194')
	})

	it.each(['', '86', '199', 'x'])('is null for %p', value => {
		expect(neighborhoodCodeOfNumber(value)).toBeNull()
	})
})

describe('neighborhoodCodeOf', () => {
	it('finds a neighborhood with or without accents', () => {
		expect(neighborhoodCodeOf('VICALVARO', 'EL CAÑAVERAL')).toBe('194')
		expect(neighborhoodCodeOf('VICÁLVARO', 'el canaveral')).toBe('194')
	})

	it('ignores spaces around hyphens in the neighborhood', () => {
		expect(
			neighborhoodCodeOf(
				'VILLAVERDE',
				'Villaverde Alto-Casco Histórico de Villaverde',
			),
		).toBe('171')
	})

	it('only looks inside the given district', () => {
		expect(neighborhoodCodeOf('CENTRO', 'EL CAÑAVERAL')).toBeNull()
	})

	it('is null for an unknown district or neighborhood', () => {
		expect(neighborhoodCodeOf('OTRO', 'SOL')).toBeNull()
		expect(neighborhoodCodeOf('CENTRO', 'OTRO')).toBeNull()
	})

	it('knows every neighborhood of the containers file', async () => {
		const csv = await Bun.file('fixtures/300276/reference.csv').text()
		const [, ...lines] = csv.trim().split('\n')
		for (const line of lines) {
			const [, , , , district, neighborhood] = line.split(';')
			expect(neighborhoodCodeOf(district, neighborhood)).not.toBeNull()
		}
	})
})
