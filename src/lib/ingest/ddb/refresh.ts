/**
 * The refresh report: each refreshable entry of a saved sheet, paired with
 * the D&D Beyond fact its label matches.
 *
 * The report is read-only and JSON-clean. It copies every digest value as it
 * is and computes no game rule; the agent and the Author decide what to
 * change from it (design.md D-1, D-3).
 */
import type { Digest } from './digest';
import type { ResetWord } from './limitedUses';
import type { AbilityFactKey, CombatFactKey, PoolFactKey } from './labels';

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
}

/**
 * Pair the saved sheet's refreshable entries with the digest's facts.
 *
 * Pre-condition: `saved` is a mapping that passed draft validation, and
 * `digest` came from a digest file. A digest with no `limitedUses`,
 * `spellSlots` or `pactMagic` field does not make it throw.
 */
export function buildRefreshReport(saved: Record<string, unknown>, digest: Digest, id: string): RefreshReport {
	void saved;
	void digest;
	void id;
	throw new Error('not implemented');
}
