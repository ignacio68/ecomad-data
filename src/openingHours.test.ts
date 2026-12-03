import { describe, expect, it } from 'bun:test'
import { normalizeSpaces, weekdayOf, weeklyOpeningHours } from './openingHours'

describe('normalizeSpaces', () => {
	it('collapses spaces, line breaks and no-break spaces', () => {
		expect(normalizeSpaces(' Lunes a sábado.\r\n Agosto  cerrado. ')).toBe(
			'Lunes a sábado. Agosto cerrado.',
		)
	})
})

describe('weekdayOf', () => {
	it.each([
		['LUNES', 'Mo'],
		['MARTES', 'Tu'],
		['MIERCOLES', 'We'],
		['Miércoles', 'We'],
		['JUEVES', 'Th'],
		['Viernes', 'Fr'],
		['SABADO', 'Sa'],
		['Sábado', 'Sa'],
		['DOMINGO', 'Su'],
		[' domingo ', 'Su'],
	] as const)('maps %p to %p', (name, day) => {
		expect(weekdayOf(name)).toBe(day)
	})

	it.each([
		'',
		'LUNES Y MARTES',
		'FESTIVOS',
		'constructor',
		'toString',
	])('is null for %p', name => {
		expect(weekdayOf(name)).toBeNull()
	})
})

describe('weeklyOpeningHours', () => {
	it('writes one rule per day in week order', () => {
		expect(
			weeklyOpeningHours([
				{ day: 'Th', start: '16:45', end: '18:45' },
				{ day: 'Mo', start: '07:45', end: '09:45' },
			]),
		).toBe('Mo 07:45-09:45; Th 16:45-18:45')
	})

	it('joins the ranges of one day, sorted and without repeats', () => {
		expect(
			weeklyOpeningHours([
				{ day: 'Mo', start: '16:45', end: '18:45' },
				{ day: 'Mo', start: '07:45', end: '09:45' },
				{ day: 'Mo', start: '16:45', end: '18:45' },
			]),
		).toBe('Mo 07:45-09:45,16:45-18:45')
	})

	it('writes a whole day as 00:00-24:00', () => {
		expect(
			weeklyOpeningHours([{ day: 'Su', start: '00:00', end: '24:00' }]),
		).toBe('Su 00:00-24:00')
	})
})
