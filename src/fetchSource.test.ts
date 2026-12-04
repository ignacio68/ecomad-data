import { describe, expect, it } from 'bun:test'
import { parseLocalFiles } from './fetchSource'

describe('parseLocalFiles', () => {
	it('maps each source id to its path, which may hold =', () => {
		expect([
			...parseLocalFiles(['300276=fixtures/a.csv', '900003=b=c.csv']),
		]).toEqual([
			['300276', 'fixtures/a.csv'],
			['900003', 'b=c.csv'],
		])
	})

	it.each(['300276', '=a.csv'])('rejects %s', entry => {
		expect(() => parseLocalFiles([entry])).toThrow(`Invalid --file ${entry}`)
	})
})
