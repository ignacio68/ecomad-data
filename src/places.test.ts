import { describe, expect, it } from 'bun:test'
import { cleanText } from './places'

// Names and addresses as they come in the files of 2026-12-03.
describe('cleanText', () => {
	it.each([
		[
			'a quote escaped twice (300276)',
			'CALLE MARIO MORENO ""CANTINFLAS"", 37',
			'CALLE MARIO MORENO "CANTINFLAS", 37',
		],
		[
			'quotes escaped once (204410)',
			'CALLE DE MARIO MORENO "CANTINFLAS" 62',
			'CALLE DE MARIO MORENO "CANTINFLAS" 62',
		],
		[
			'a run of spaces (204410)',
			'CALLE   BAJA DE LA IGLESIA 25',
			'CALLE BAJA DE LA IGLESIA 25',
		],
		[
			'a space before a comma (300384)',
			'PASEO ACACIAS ,22',
			'PASEO ACACIAS, 22',
		],
		[
			'spaces before a comma (300384)',
			'PASEO PONTONES  ,19',
			'PASEO PONTONES, 19',
		],
		[
			'a space on each side of a comma (900003)',
			'MARIA SEVILLA DIAGO , CALLE Nº24 - SUECIA',
			'MARIA SEVILLA DIAGO, CALLE Nº24 - SUECIA',
		],
		[
			'a comma without a space after (300384)',
			'CALLE BARQUILLO,17',
			'CALLE BARQUILLO, 17',
		],
		[
			'a comma without a space after, before a word (900003)',
			'MONTES DE BARBANZA,CALLE Nº9',
			'MONTES DE BARBANZA, CALLE Nº9',
		],
		[
			'a comma already followed by one space (204410)',
			'AVENIDA QUINTA, 15',
			'AVENIDA QUINTA, 15',
		],
		['a space before a final comma', 'CALLE MAYOR ,', 'CALLE MAYOR,'],
		[
			'no-break spaces (300198)',
			'Avenida de la Peseta, 59',
			'Avenida de la Peseta, 59',
		],
		[
			'a no-break space next to a space (900003)',
			'CAMPUS SUR  - C/ ARBOLEDA',
			'CAMPUS SUR - C/ ARBOLEDA',
		],
		[
			'a name with a no-break space (300198)',
			'Centro Municipal de Mayores Nicanor Barroso',
			'Centro Municipal de Mayores Nicanor Barroso',
		],
		['spaces around', '  CALLE MAYOR, 1  ', 'CALLE MAYOR, 1'],
		['only spaces', '   ', null],
	])('cleans %s', (_, text, expected) => {
		expect(cleanText(text)).toBe(expected)
	})

	it('keeps a missing text missing', () => {
		expect(cleanText(null)).toBeNull()
	})
})
