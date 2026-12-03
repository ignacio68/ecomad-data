import type { WEEKDAYS } from '../constants/openingHours'

export type Weekday = (typeof WEEKDAYS)[keyof typeof WEEKDAYS]

// One weekly opening: a day and a time range (HH:MM, END_OF_DAY allowed).
export interface WeeklySlot {
	day: Weekday
	start: string
	end: string
}
