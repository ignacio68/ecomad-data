export type Position = [number, number]

export type GeometryShape =
	| { type: 'Point'; coordinates: Position }
	| { type: 'MultiPoint' | 'LineString'; coordinates: Position[] }
	| { type: 'MultiLineString' | 'Polygon'; coordinates: Position[][] }
	| { type: 'MultiPolygon'; coordinates: Position[][][] }
