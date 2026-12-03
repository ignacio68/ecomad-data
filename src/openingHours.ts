import { WEEKDAY_ORDER, WEEKDAYS } from './constants/openingHours'
import type { Weekday, WeeklySlot } from './types/openingHours'

// Collapses every run of whitespace, line breaks and no-break spaces
// included, into one space.
export const normalizeSpaces = (text: string) =>
	text.replace(/\s+/gu, ' ').trim()

const isWeekdayName = (name: string): name is keyof typeof WEEKDAYS =>
	Object.hasOwn(WEEKDAYS, name)

export const weekdayOf = (name: string): Weekday | null => {
	const key = name.normalize('NFD').replace(/\p{M}/gu, '').trim().toUpperCase()
	return isWeekdayName(key) ? WEEKDAYS[key] : null
}

// 'Mo 07:45-09:45,16:45-18:45; Th 10:00-12:00': one rule per day, in week
// order, with its ranges sorted and without repeats.
export const weeklyOpeningHours = (slots: readonly WeeklySlot[]) =>
	WEEKDAY_ORDER.flatMap(day => {
		const ranges = [
			...new Set(
				slots
					.filter(slot => slot.day === day)
					.map(({ start, end }) => `${start}-${end}`),
			),
		].sort()
		return ranges.length === 0 ? [] : [`${day} ${ranges.join(',')}`]
	}).join('; ')
