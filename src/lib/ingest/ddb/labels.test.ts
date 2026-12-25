import { describe, expect, it } from 'vitest';
import { abilityFact, combatFact, poolFact, toNumber } from './labels';
import type { Digest } from './digest';

const digest = {
	limitedUses: [{ name: 'Wild Shape', max: 2, reset: 'short rest' }],
	spellSlots: [{ level: 1, slots: 4 }],
	pactMagic: null
} as unknown as Digest;

describe('refresh fact label matching', () => {
	it.each([
		['Wisdom', 'ability:wisdom'],
		['Wis', 'ability:wisdom'],
		['  WISDOM  ', 'ability:wisdom']
	])('matches ability label %s', (label, expected) => {
		expect(abilityFact(label)).toBe(expected);
	});

	it.each([
		['Armor Class', 'armorClass'],
		['AC', 'armorClass'],
		['Speed', 'speed'],
		['Init', 'initiative']
	])('matches combat label %s', (label, expected) => {
		expect(combatFact(label)).toBe(expected);
	});

	it.each(['Constructor', 'toString', '__proto__', 'hasOwnProperty'])('matches no fact for the prototype key %s', (label) => {
		expect(abilityFact(label)).toBeUndefined();
		expect(combatFact(label)).toBeUndefined();
	});

	it('matches a limited use, a slot level, and pact labels', () => {
		expect(poolFact('Wild Shape', digest)).toBe('limitedUse:Wild Shape');
		expect(poolFact('L1 Slots', digest)).toBe('slots:1');
		expect(poolFact('Pact Magic', digest)).toBe('pactMagic');
	});

	it('reads signed numeric strings as numbers and rejects non-finite values', () => {
		expect(toNumber('+2')).toBe(2);
		expect(toNumber(-2)).toBe(-2);
		expect(toNumber('two')).toBeUndefined();
		expect(toNumber(Number.POSITIVE_INFINITY)).toBeUndefined();
	});
});
