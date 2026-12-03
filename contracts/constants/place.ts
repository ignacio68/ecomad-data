// Municipality of Madrid with a margin; data quality checks the real polygon.
export const MADRID_BOUNDS = {
	west: -3.95,
	south: 40.25,
	east: -3.45,
	north: 40.7,
}

export const SOURCE_MAX_LENGTH = 64

export const SOURCE_PATTERN = /^[a-z0-9][a-z0-9_-]*$/
export const PLACE_ID_PATTERN = new RegExp(
	`^[a-z0-9][a-z0-9_-]{0,${SOURCE_MAX_LENGTH - 1}}:[A-Za-z0-9_.:-]+$`,
)
export const ATTRIBUTE_KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/

export const PLACE_ID_MAX_LENGTH = 160
export const NAME_MAX_LENGTH = 200
export const ADDRESS_MAX_LENGTH = 300
export const AREA_CODE_MAX_LENGTH = 16
export const ATTRIBUTES_MAX_ENTRIES = 32
export const ATTRIBUTE_KEY_MAX_LENGTH = 64
export const ATTRIBUTE_TEXT_MAX_LENGTH = 500
export const GEOMETRY_POSITIONS_MAX_COUNT = 4000
export const PARTS_MAX_COUNT = 100
export const LINE_MIN_POSITIONS = 2
export const RING_MIN_POSITIONS = 4

// The row limits fit any valid place. A position inside Madrid takes at most
// 41 JSON characters, and every line or ring has 2 or more positions, so 50
// per position covers the brackets. JSON.stringify writes a UTF-16 unit as
// 6 characters at most (\u0000), and a key needs no escaping.
const JSON_CHARACTERS_PER_POSITION = 50
const JSON_ESCAPE_MAX_FACTOR = 6
const JSON_ATTRIBUTE_ENTRY_OVERHEAD = 8
export const GEOMETRY_JSON_MAX_LENGTH =
	GEOMETRY_POSITIONS_MAX_COUNT * JSON_CHARACTERS_PER_POSITION
export const ATTRIBUTES_JSON_MAX_LENGTH =
	ATTRIBUTES_MAX_ENTRIES *
	(ATTRIBUTE_KEY_MAX_LENGTH +
		ATTRIBUTE_TEXT_MAX_LENGTH * JSON_ESCAPE_MAX_FACTOR +
		JSON_ATTRIBUTE_ENTRY_OVERHEAD)
