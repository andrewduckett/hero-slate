/**
 * The label rules that match a sheet entry to a digest fact.
 *
 * One module serves the cross-check and the refresh report, so the two can
 * never disagree on what a label means (design.md D-2). Every matcher
 * compares labels case-insensitively, after it trims them and collapses
 * whitespace. A matcher returns `undefined` when no rule fits, and never
 * throws.
 */
import type { AbilityKey, Digest } from './digest';

export type AbilityFactKey = `ability:${AbilityKey}`;
export type CombatFactKey = 'armorClass' | 'speed' | 'initiative';
export type PoolFactKey = `limitedUse:${string}` | `slots:${number}` | 'pactMagic';

/**
 * `ability:<key>` for an ability's full name or three-letter abbreviation,
 * such as `Wisdom` or `Wis`.
 */
export function abilityFact(label: string): AbilityFactKey | undefined {
	void label;
	throw new Error('not implemented');
}

/** `armorClass`, `speed` or `initiative`, for the labels such as `Armor Class`, `AC` and `Init`. */
export function combatFact(label: string): CombatFactKey | undefined {
	void label;
	throw new Error('not implemented');
}

/**
 * The fact a pool label names, tried in the cross-check's order:
 * 1. `limitedUse:<name>` when the label equals a limited use's name. The key
 *    holds the digest's spelling, and the first of two same-named uses wins.
 * 2. `slots:<N>` for one of the five slot-label forms, such as `L3 Slots`,
 *    whatever the digest's `spellSlots` holds.
 * 3. `pactMagic` for `Pact Slots` or `Pact Magic`, whatever the digest holds.
 *
 * A digest with no `limitedUses`, `spellSlots` or `pactMagic` field does not
 * make it throw.
 */
export function poolFact(label: string, digest: Digest): PoolFactKey | undefined {
	void label;
	void digest;
	throw new Error('not implemented');
}

/** A finite number, or a signed numeric string such as `"+5"`, read as its number. */
export function toNumber(value: unknown): number | undefined {
	void value;
	throw new Error('not implemented');
}
