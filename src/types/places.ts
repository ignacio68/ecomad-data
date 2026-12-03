import type { Place } from '../../contracts/validators/placeValidators'

export type PlaceAttributes = Place['properties']['attributes']

export interface PointPlaceFields {
	id: string
	source: string
	category: string
	lng: number
	lat: number
	name: string | null
	address: string | null
	districtCode: string | null
	neighborhoodCode: string | null
	attributes: PlaceAttributes
}
