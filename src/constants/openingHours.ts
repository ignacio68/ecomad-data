// Day names of the sources, without accents and in capitals, to the day
// abbreviations of the OpenStreetMap opening_hours syntax.
export const WEEKDAYS = {
	LUNES: 'Mo',
	MARTES: 'Tu',
	MIERCOLES: 'We',
	JUEVES: 'Th',
	VIERNES: 'Fr',
	SABADO: 'Sa',
	DOMINGO: 'Su',
} as const

export const WEEKDAY_ORDER = Object.values(WEEKDAYS)

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
export const START_OF_DAY = '00:00'
export const END_OF_DAY = '24:00'

export const MISSING_OPENING_HOURS = {
	unknownText: 'no openingHours: schedule text not in the table',
	unmatchedRule: 'no openingHours: schedule text does not match the rule',
	unexpectedSlot: 'no openingHours: unexpected day or time',
} as const
