import { describe, expect, it } from 'bun:test'
import { districtCodeOf, neighborhoodCodeOf } from './madridAreas.ts'

describe('districtCodeOf', () => {
	it('finds a district with or without accents', () => {
		expect(districtCodeOf('CHAMARTIN')).toBe('05')
		expect(districtCodeOf(' Chamartín ')).toBe('05')
	})

	it('is null for an unknown district', () => {
		expect(districtCodeOf('OTRO')).toBeNull()
	})
})

describe('neighborhoodCodeOf', () => {
	it('finds a neighborhood with or without accents', () => {
		expect(neighborhoodCodeOf('VICALVARO', 'EL CAÑAVERAL')).toBe('194')
		expect(neighborhoodCodeOf('VICÁLVARO', 'el canaveral')).toBe('194')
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
