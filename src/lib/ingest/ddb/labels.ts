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

const ABILITY_ALIASES: Record<string, AbilityKey> = {
	strength: 'strength',
	str: 'strength',
	dexterity: 'dexterity',
	dex: 'dexterity',
	constitution: 'constitution',
	con: 'constitution',
	intelligence: 'intelligence',
	int: 'intelligence',
	wisdom: 'wisdom',
	wis: 'wisdom',
	charisma: 'charisma',
	cha: 'charisma'
};

const COMBAT_ALIASES: Record<string, CombatFactKey> = {
	'armor class': 'armorClass',
	ac: 'armorClass',
	speed: 'speed',
	initiative: 'initiative',
	init: 'initiative'
};

const ORDINAL_SUFFIX: Record<number, string> = {
	1: 'st',
	2: 'nd',
	3: 'rd',
	4: 'th',
	5: 'th',
	6: 'th',
	7: 'th',
	8: 'th',
	9: 'th'
};

/** The five slot-label forms the spec defines, as one anchored expression. */
const SLOT_LABEL =
	/^(?:l(?<ln>[1-9]) slots|level (?<lv>[1-9]) slots|level (?<lvs>[1-9]) spell slots|(?<ord>[1-9])(?<ordSuffix>st|nd|rd|th) level slots|(?<ords>[1-9])(?<ordsSuffix>st|nd|rd|th) level spell slots)$/;

const PACT_LABEL = /^pact (slots|magic)$/;

export function normalizeLabel(label: string): string {
	return label.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** The spell level a normalized label names, or `undefined` when it is not one of the five slot-label forms. */
function slotLabelLevel(label: string): number | undefined {
	const match = SLOT_LABEL.exec(label);
	if (!match?.groups) return undefined;
	const { ln, lv, lvs, ord, ordSuffix, ords, ordsSuffix } = match.groups;
	if (ln) return Number(ln);
	if (lv) return Number(lv);
	if (lvs) return Number(lvs);
	if (ord && ordSuffix === ORDINAL_SUFFIX[Number(ord)]) return Number(ord);
	if (ords && ordsSuffix === ORDINAL_SUFFIX[Number(ords)]) return Number(ords);
	return undefined;
}

/**
 * `ability:<key>` for an ability's full name or three-letter abbreviation,
 * such as `Wisdom` or `Wis`.
 */
export function abilityFact(label: string): AbilityFactKey | undefined {
	const normalized = normalizeLabel(label);
	return Object.hasOwn(ABILITY_ALIASES, normalized) ? `ability:${ABILITY_ALIASES[normalized]}` : undefined;
}

/** `armorClass`, `speed` or `initiative`, for the labels such as `Armor Class`, `AC` and `Init`. */
export function combatFact(label: string): CombatFactKey | undefined {
	const normalized = normalizeLabel(label);
	return Object.hasOwn(COMBAT_ALIASES, normalized) ? COMBAT_ALIASES[normalized] : undefined;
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
	const normalized = normalizeLabel(label);
	const limitedUse = (digest.limitedUses ?? []).find((use) => normalizeLabel(use.name) === normalized);
	if (limitedUse) return `limitedUse:${limitedUse.name}`;
	const slotLevel = slotLabelLevel(normalized);
	if (slotLevel !== undefined) return `slots:${slotLevel}`;
	if (PACT_LABEL.test(normalized)) return 'pactMagic';
	return undefined;
}

/** A finite number, or a signed numeric string such as `"+5"`, read as its number. */
export function toNumber(value: unknown): number | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) return value;
	if (typeof value === 'string' && /^[+-]?\d+(\.\d+)?$/.test(value.trim())) {
		return Number(value.trim());
	}
	return undefined;
}
