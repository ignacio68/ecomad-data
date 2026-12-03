import { MADRID_DISTRICTS } from './constants/madridAreas'

// Names are compared without accents or case, since sources spell them both
// ways.
const normalizeName = (name: string) =>
	name.normalize('NFD').replace(/\p{M}/gu, '').trim().toUpperCase()

const DISTRICT_BY_NAME = new Map(
	MADRID_DISTRICTS.map(district => [normalizeName(district.name), district]),
)

export const districtCodeOf = (name: string) =>
	DISTRICT_BY_NAME.get(normalizeName(name))?.code ?? null

export const neighborhoodCodeOf = (districtName: string, name: string) =>
	DISTRICT_BY_NAME.get(normalizeName(districtName))?.neighborhoods[
		normalizeName(name)
	] ?? null
