import { DISTRICT_CODE_LENGTH, MADRID_DISTRICTS } from './constants/madridAreas'

// Names are compared without accents, case or spaces around hyphens, since
// sources spell them all those ways ('San Blas - Canillejas').
const normalizeName = (name: string) =>
	name
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/\s*-\s*/g, '-')
		.trim()
		.toUpperCase()

const DISTRICT_BY_NAME = new Map(
	MADRID_DISTRICTS.map(({ name, code, neighborhoods }) => [
		normalizeName(name),
		{
			code,
			neighborhoods: new Map(
				Object.entries(neighborhoods).map(
					([neighborhood, neighborhoodCode]) => [
						normalizeName(neighborhood),
						neighborhoodCode,
					],
				),
			),
		},
	]),
)

export const districtCodeOf = (name: string) =>
	DISTRICT_BY_NAME.get(normalizeName(name))?.code ?? null

export const neighborhoodCodeOf = (districtName: string, name: string) =>
	DISTRICT_BY_NAME.get(normalizeName(districtName))?.neighborhoods.get(
		normalizeName(name),
	) ?? null

const DISTRICT_CODES = new Set(MADRID_DISTRICTS.map(({ code }) => code))
const NEIGHBORHOOD_CODES = new Set(
	MADRID_DISTRICTS.flatMap(({ neighborhoods }) => Object.values(neighborhoods)),
)

// Sources write district numbers with or without the leading zero ('5', '05').
export const districtCodeOfNumber = (value: string) => {
	const code = value.trim().padStart(DISTRICT_CODE_LENGTH, '0')
	return DISTRICT_CODES.has(code) ? code : null
}

export const neighborhoodCodeOfNumber = (value: string) => {
	const code = value.trim()
	return NEIGHBORHOOD_CODES.has(code) ? code : null
}
