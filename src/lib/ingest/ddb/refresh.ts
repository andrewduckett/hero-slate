/**
 * The refresh report: each refreshable entry of a saved sheet, paired with
 * the D&D Beyond fact its label matches.
 *
 * The report is read-only and JSON-clean. It copies every digest value as it
 * is and computes no game rule; the agent and the Author decide what to
 * change from it (design.md D-1, D-3).
 */
import { ABILITY_ORDER, type AbilityKey, type Digest } from './digest';
import type { LimitedUse, ResetWord } from './limitedUses';
import { abilityFact, combatFact, normalizeLabel, poolFact, toNumber, type AbilityFactKey, type CombatFactKey, type PoolFactKey } from './labels';
import { validEntries } from '#lib/character/entries';
import { resolvePools } from '#lib/character/pools';
import { buildRowFacts, buildRows, type RefreshRow, type RowFact, type RowMatches } from './rows';

/**
 * A key for one digest fact a refreshable entry can take. `slots` alone
 * stands for every slot level when the digest cannot read `spellSlots`.
 */
export type FactKey = 'level' | 'hitPointsMax' | AbilityFactKey | CombatFactKey | PoolFactKey | 'slots';

export type RefreshBlock = 'level' | 'hitPoints' | 'abilities' | 'combat' | 'pools';

/**
 * - `same`: the saved value equals the digest value.
 * - `differs`: they are not equal, or the saved value is not a number.
 * - `no-match`: no label rule matches; `fact` and `dndBeyond` are `null`.
 * - `unknown`: the matched fact is `null` in the digest; `reason` says why.
 * - `not-shown`: a slot or pact label matches a fact the digest does not show.
 */
export type RefreshStatus = 'same' | 'differs' | 'no-match' | 'unknown' | 'not-shown';

/** A JSON value, as the saved YAML file holds it. */
export type SavedValue = null | boolean | number | string | SavedValue[] | { [key: string]: SavedValue };

export interface RefreshEntry {
	block: RefreshBlock;
	/** The saved label, for an ability, a combat entry or a pool. */
	label?: string;
	/** The saved pool id, for a pool. */
	id?: string;
	/** The value as the file holds it, before any reading; `null` when the entry has none. */
	saved: SavedValue;
	fact: FactKey | null;
	dndBeyond: number | null;
	status: RefreshStatus;
	/** The digest's reason, only when `status` is `unknown`. */
	reason?: string;
}

export interface RefreshFact {
	fact: FactKey;
	/** A name the Author can read, such as `Wisdom` or `Level 1 spell slots`. */
	name: string;
	value: number | null;
	/** The digest's reason, only when `value` is `null`. */
	reason?: string;
	/** The digest's reset word, only for a limited use. */
	reset?: ResetWord | null;
}

export interface RefreshReport {
	/** The character's logical id. */
	id: string;
	/**
	 * `level` and `hitPoints.max` when the saved file has that field, then
	 * each ability, combat entry and pool the app would render, in saved order.
	 */
	entries: RefreshEntry[];
	/**
	 * One item per fact key, in this order: `level`, `hitPointsMax`, the six
	 * abilities in `ABILITY_ORDER`, `armorClass`, `speed`, `initiative`, each
	 * limited use in digest order, each slot level (or one `slots`), then
	 * `pactMagic` when the digest has Pact Magic or a reason for it.
	 */
	facts: RefreshFact[];
	/**
	 * Each `limitedUse:`, `slots:` and `pactMagic` key with a known value
	 * that no saved pool matches by a label rule, in the order of `facts`.
	 */
	newPools: FactKey[];
	/** One item per digest action, spell, skill and `spellcasting` entry a row can match. */
	rowFacts: RowFact[];
	/** One item per section row the app renders, in render order. */
	rows: RefreshRow[];
}

const ABILITY_NAMES: Record<AbilityKey, string> = {
	strength: 'Strength',
	dexterity: 'Dexterity',
	constitution: 'Constitution',
	intelligence: 'Intelligence',
	wisdom: 'Wisdom',
	charisma: 'Charisma'
};

/** The digest side of a matched fact: its value, or why it has none, or that it is not shown. */
type Lookup = { value: number } | { value: null; reason: string } | { notShown: true };

function isMap(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asSaved(value: unknown): SavedValue {
	return value === undefined ? null : (value as SavedValue);
}

/** Limited uses with one name each: the first of two same-named uses wins, as `poolFact` matches it. */
function uniqueLimitedUses(digest: Digest): LimitedUse[] {
	const seen = new Set<string>();
	return (digest.limitedUses ?? []).filter((use) => {
		const name = normalizeLabel(use.name);
		if (seen.has(name)) return false;
		seen.add(name);
		return true;
	});
}

function lookupPoolFact(fact: PoolFactKey, digest: Digest): Lookup {
	if (fact.startsWith('limitedUse:')) {
		const name = fact.slice('limitedUse:'.length);
		const use = (digest.limitedUses ?? []).find((candidate) => candidate.name === name);
		if (!use) return { notShown: true };
		return use.max === null ? { value: null, reason: use.maxReason ?? '' } : { value: use.max };
	}
	if (fact.startsWith('slots:')) {
		const spellSlots = digest.spellSlots ?? null;
		if (spellSlots === null) return { value: null, reason: digest.spellSlotsReason ?? '' };
		const level = Number(fact.slice('slots:'.length));
		const entry = spellSlots.find((candidate) => candidate.level === level);
		return entry ? { value: entry.slots } : { notShown: true };
	}
	const pactMagic = digest.pactMagic ?? null;
	if (pactMagic !== null) return { value: pactMagic.slots };
	const reason = digest.pactMagicReason ?? null;
	return reason !== null ? { value: null, reason } : { notShown: true };
}

function entry(
	fields: Pick<RefreshEntry, 'block' | 'label' | 'id'>,
	savedValue: unknown,
	fact: FactKey | undefined,
	lookup: Lookup | undefined
): RefreshEntry {
	const saved = asSaved(savedValue);
	const base = { ...fields, saved };
	if (fact === undefined || lookup === undefined) {
		return { ...base, fact: null, dndBeyond: null, status: 'no-match' };
	}
	if ('notShown' in lookup) {
		return { ...base, fact, dndBeyond: null, status: 'not-shown' };
	}
	if (lookup.value === null) {
		return { ...base, fact, dndBeyond: null, status: 'unknown', reason: lookup.reason };
	}
	const status = toNumber(savedValue) === lookup.value ? 'same' : 'differs';
	return { ...base, fact, dndBeyond: lookup.value, status };
}

function buildEntries(saved: Record<string, unknown>, digest: Digest): RefreshEntry[] {
	const entries: RefreshEntry[] = [];

	if (Object.hasOwn(saved, 'level')) {
		entries.push(entry({ block: 'level' }, saved.level, 'level', { value: digest.level }));
	}
	if (isMap(saved.hitPoints) && Object.hasOwn(saved.hitPoints, 'max')) {
		entries.push(entry({ block: 'hitPoints' }, saved.hitPoints.max, 'hitPointsMax', { value: digest.hitPointsMax }));
	}

	for (const ability of validEntries(saved.abilities)) {
		const fact = abilityFact(ability.label);
		const lookup = fact && { value: digest.abilities[fact.slice('ability:'.length) as AbilityKey] };
		entries.push(entry({ block: 'abilities', label: ability.label }, ability.value, fact, lookup));
	}

	for (const combat of validEntries(saved.combat)) {
		const fact = combatFact(combat.label);
		let lookup: Lookup | undefined;
		if (fact === 'armorClass') {
			lookup = digest.armorClass === null ? { value: null, reason: digest.armorClassReason ?? '' } : { value: digest.armorClass };
		} else if (fact) {
			lookup = { value: digest[fact] };
		}
		entries.push(entry({ block: 'combat', label: combat.label }, combat.value, fact, lookup));
	}

	for (const pool of resolvePools(saved.pools, null)) {
		const fact = poolFact(pool.label, digest);
		const lookup = fact && lookupPoolFact(fact, digest);
		entries.push(entry({ block: 'pools', label: pool.label, id: pool.id }, pool.max, fact, lookup));
	}

	return entries;
}

function known(fact: FactKey, name: string, value: number): RefreshFact {
	return { fact, name, value };
}

function unknown(fact: FactKey, name: string, value: number | null, reason: string | null): RefreshFact {
	return value === null ? { fact, name, value, reason: reason ?? '' } : { fact, name, value };
}

function buildFacts(digest: Digest): RefreshFact[] {
	const facts: RefreshFact[] = [known('level', 'Level', digest.level), known('hitPointsMax', 'Hit Points', digest.hitPointsMax)];

	for (const key of ABILITY_ORDER) {
		facts.push(known(`ability:${key}`, ABILITY_NAMES[key], digest.abilities[key]));
	}
	facts.push(
		unknown('armorClass', 'Armor Class', digest.armorClass, digest.armorClassReason),
		known('speed', 'Speed', digest.speed),
		known('initiative', 'Initiative', digest.initiative)
	);

	for (const use of uniqueLimitedUses(digest)) {
		facts.push({ ...unknown(`limitedUse:${use.name}`, use.name, use.max, use.maxReason), reset: use.reset });
	}

	const spellSlots = digest.spellSlots ?? null;
	if (spellSlots === null) {
		facts.push(unknown('slots', 'Spell slots', null, digest.spellSlotsReason));
	} else {
		const levels = new Set<number>();
		for (const slot of spellSlots) {
			if (levels.has(slot.level)) continue;
			levels.add(slot.level);
			facts.push(known(`slots:${slot.level}`, `Level ${slot.level} spell slots`, slot.slots));
		}
	}

	const pactMagic = digest.pactMagic ?? null;
	const pactMagicReason = digest.pactMagicReason ?? null;
	if (pactMagic !== null || pactMagicReason !== null) {
		facts.push(unknown('pactMagic', 'Pact Magic', pactMagic?.slots ?? null, pactMagicReason));
	}

	return facts;
}

function isPoolFact(fact: FactKey): fact is PoolFactKey {
	return fact.startsWith('limitedUse:') || fact.startsWith('slots:') || fact === 'pactMagic';
}

/** A renamed pool that no rule matches, such as `1st Level`, leaves its fact listed; the skill drops it once the Author confirms the match. */
function buildNewPools(saved: Record<string, unknown>, digest: Digest, facts: RefreshFact[]): FactKey[] {
	const matched = new Set(resolvePools(saved.pools, null).map((pool) => poolFact(pool.label, digest)));
	return facts.filter((item) => isPoolFact(item.fact) && item.value !== null && !matched.has(item.fact)).map((item) => item.fact);
}

/**
 * Pair the saved sheet's refreshable entries with the digest's facts, and
 * its section rows with the digest items they match.
 *
 * Pre-condition: `saved` is a mapping that passed draft validation, and
 * `digest` came from a digest file. A digest with no `limitedUses`,
 * `spellSlots`, `pactMagic`, `actions`, `spells`, `skills`, `spellcasting`
 * or `classes` field does not make it throw. `matches`, when given, are the
 * Author's confirmed row matches and passed `matchesFault`; without them,
 * each row's `match` is its `suggested` list.
 */
export function buildRefreshReport(saved: Record<string, unknown>, digest: Digest, id: string, matches?: RowMatches): RefreshReport {
	const facts = buildFacts(digest);
	const rowFacts = buildRowFacts(digest);
	return {
		id,
		entries: buildEntries(saved, digest),
		facts,
		newPools: buildNewPools(saved, digest, facts),
		rowFacts,
		rows: buildRows(saved, digest, rowFacts, matches)
	};
}
