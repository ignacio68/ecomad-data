// Rows grouped in one place farther apart than this are reported.
export const MAX_GROUP_SPREAD_M = 100
// Mean Earth radius (IUGG), enough for distances inside a city.
export const EARTH_RADIUS_M = 6_371_008.8
// A category fails if it has fewer places than this share below its reference.
export const MAX_CATEGORY_DROP_RATIO = 0.2

// A quote escaped twice by the source ("" inside the field).
export const DOUBLED_QUOTE = /""/g
// \s also matches no-break spaces (U+00A0) and the other Unicode spaces.
export const WHITESPACE_RUN = /\s+/g
// A space before a comma, with whatever spaces follow it.
export const SPACE_BEFORE_COMMA = / ,\s*/g
