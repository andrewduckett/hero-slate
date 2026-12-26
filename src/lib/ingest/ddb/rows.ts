/**
 * The row half of the refresh report: the digest items a section row can
 * match, and each rendered row with its pills.
 *
 * The rows are the ones `resolveSections` renders, and the pills are the
 * ones `parse` finds, so the report never disagrees with the sheet. Like the
 * rest of the report, it copies digest values as they are and computes no
 * game rule (design.md D-2 to D-5).
 */
import type { Digest } from './digest';
import type { Spell, SpellStatus, SpellWay } from './spells';

export type RowFactKind = 'action' | 'spell' | 'skill' | 'spellcasting';

/** `action:<name>`, `spell:<name>`, `skill:<name>` or `spellcasting:<className>`, with the digest's spelling. */
export type RowFactKey = `${RowFactKind}:${string}`;

export type RowNumberField = 'toHit' | 'damage' | 'healing' | 'saveDc' | 'bonus';

/**
 * One digest item a row can match.
 *
 * The number fields an item can have depend on its kind:
 * - `action`: `toHit`, `damage`, `saveDc`
 * - `spell`: `toHit`, `damage`, `healing`, `saveDc`, from the way `pickWay`
 *   chooses; a spell with no ways has none
 * - `skill`: `bonus`
 * - `spellcasting`: `toHit`, from `spellAttack`, and `saveDc`
 *
 * A field is present when the digest gives a value, or `null` with a reason.
 * A missing field means the item has no number of that kind; `null` means
 * the number is unknown, and `reasons` then holds the digest's reason for it.
 */
export interface RowFact {
	fact: RowFactKey;
	kind: RowFactKind;
	/** The digest's name, or the class name for a `spellcasting` entry. */
	name: string;
	toHit?: number | null;
	damage?: string | null;
	healing?: string | null;
	saveDc?: number | null;
	bonus?: number | null;
	/** The digest's reason for each field that is `null`; absent when no field is `null`. */
	reasons?: Partial<Record<RowNumberField, string>>;
}

/**
 * The form of a pill's trimmed inner text:
 * - `bonus`: `^[+-]\d+$`, such as `+6`
 * - `toHit`: `^d20[+-]\d+$`, such as `d20+8`
 * - `dice`: `^\d+d\d+(?:[+-]\d+)?$`, such as `2d10` or `1d8+5`
 * - `dc`: `^DC \d+$`, such as `DC 14`
 * - `other`: anything else, such as `DC16 Con`, `2d8 + 5` or `+d4`
 */
export type PillForm = 'bonus' | 'toHit' | 'dice' | 'dc' | 'other';

/** Why a pill is `not-checked`, in the order the cases are tried. */
export type PillWhy = 'irregular' | 'no-match' | 'same-form' | 'no-number' | 'two-numbers' | 'unknown' | 'skills-differ';

export interface SkillBonus {
	name: string;
	bonus: number;
}

interface PillBase {
	/** The pill exactly as the body holds it, brackets included, so an edit can replace that text. */
	text: string;
	form: PillForm;
}

/** The pill equals the D&D Beyond value. */
export interface SamePill extends PillBase {
	status: 'same';
	/** The number for `bonus`, `toHit` and `dc`; the dice string for `dice`. */
	dndBeyond: number | string;
}

/** The pill does not equal the D&D Beyond value. */
export interface DiffersPill extends PillBase {
	status: 'differs';
	dndBeyond: number | string;
	/** The new pill text in the pill's own form, such as `[[d20+9]]`, `[[-1]]`, `[[DC 15]]` or `[[1d8+6]]`. */
	suggested: string;
}

/** The refresh does not compare the pill; it has no `dndBeyond` and no `suggested`. */
export interface NotCheckedPill extends PillBase {
	status: 'not-checked';
	why: PillWhy;
	/** The matched item's reason, only when `why` is `unknown`. */
	reason?: string;
	/** Each matched skill's bonus in `match` order, only when `why` is `skills-differ`. */
	bonuses?: SkillBonus[];
}

export type RowPill = SamePill | DiffersPill | NotCheckedPill;

/** One section row the app renders. */
export interface RefreshRow {
	/** `<section>.<row>`, both counted from 1 over the rendered sections and rows, such as `2.3`. */
	key: string;
	/** The section's title. */
	section: string;
	/** The row's title, only when it has one. */
	title?: string;
	/** The row's body, as the file holds it. */
	body: string;
	/** The fact keys the name rule gives: none, or one. */
	suggested: RowFactKey[];
	/** The row's list in the matches, `[]` when the matches do not name it, or `suggested` when there are no matches. */
	match: RowFactKey[];
	/** One item per pill `parse` finds in the body, in body order. */
	pills: RowPill[];
}

/**
 * The row matches the Author confirmed: row key → fact keys. An empty list
 * matches no item; a list of more than one holds only `skill:` keys.
 */
export type RowMatches = Record<string, RowFactKey[]>;

/**
 * One item per digest action, spell, skill and `spellcasting` entry, in that
 * order, each kind in digest order. Within one kind, the first item with a
 * name wins.
 *
 * Pre-condition: `digest` passed the refresh command's digest-shape check.
 * An absent `actions`, `spells`, `skills` or `spellcasting` list reads as
 * empty, and does not make it throw.
 */
export function buildRowFacts(digest: Digest): RowFact[] {
	const items: RowFact[] = [];
	const seen = new Set<RowFactKey>();
	function add(kind: RowFactKind, name: string, numbers: NumberSource[]): void {
		const fact: RowFactKey = `${kind}:${name}`;
		if (seen.has(fact)) return;
		seen.add(fact);
		items.push(withNumbers({ fact, kind, name }, numbers));
	}

	for (const action of digest.actions ?? []) {
		add('action', action.name, [
			['toHit', action.toHit, action.toHitReason],
			['damage', action.damage, action.damageReason],
			['saveDc', action.saveDc, action.saveDcReason]
		]);
	}
	for (const spell of digest.spells ?? []) {
		const way = pickWay(spell);
		add('spell', spell.name, way === undefined ? [] : [
			['toHit', way.toHit, way.toHitReason],
			['damage', way.damage, way.damageReason],
			['healing', way.healing, way.healingReason],
			['saveDc', way.saveDc, way.saveDcReason]
		]);
	}
	for (const skill of digest.skills ?? []) {
		add('skill', skill.name, [['bonus', skill.bonus, skill.bonusReason]]);
	}
	for (const entry of digest.spellcasting ?? []) {
		add('spellcasting', entry.className, [
			['toHit', entry.spellAttack, entry.spellAttackReason],
			['saveDc', entry.saveDc, entry.saveDcReason]
		]);
	}
	return items;
}

type NumberSource = [RowNumberField, number | string | null, string | null];

/** A `null` with no reason means the item has no number of that kind, so it gets no field at all. */
function withNumbers(item: RowFact, numbers: NumberSource[]): RowFact {
	const fields = item as unknown as Record<string, unknown>;
	for (const [field, value, reason] of numbers) {
		if (value !== null) {
			fields[field] = value;
		} else if (reason !== null && reason !== undefined) {
			fields[field] = null;
			item.reasons = { ...item.reasons, [field]: reason };
		}
	}
	return item;
}

const WAY_ORDER: SpellStatus[] = ['cantrip', 'always', 'granted', 'prepared', 'not-prepared'];

/** The rule step 8 of the skill uses to write a Magic row: earliest status first, then digest order. */
function pickWay(spell: Spell): SpellWay | undefined {
	let best: SpellWay | undefined;
	for (const way of spell.ways ?? []) {
		if (best === undefined || WAY_ORDER.indexOf(way.status) < WAY_ORDER.indexOf(best.status)) best = way;
	}
	return best;
}

/**
 * Each section row `resolveSections` renders, in render order, with its
 * suggested match, its match and its pills.
 *
 * Without `matches`, each row's `match` is its `suggested` list. With
 * `matches`, it is the row's list there, or `[]` for a row it does not name.
 *
 * Pre-condition: `matches`, when given, passed `matchesFault` against the
 * rows and `rowFacts` of the same saved file and digest. `digest.classes`
 * gives each class's level for the `Cast a Spell` rule; an absent list
 * reads as empty.
 */
export function buildRows(saved: Record<string, unknown>, digest: Digest, rowFacts: RowFact[], matches?: RowMatches): RefreshRow[] {
	void saved;
	void digest;
	void rowFacts;
	void matches;
	// Stub: no rows until task 2.1 builds them, for the reason `buildRowFacts` gives.
	return [];
}

/**
 * The first fault of a parsed matches file, or `undefined` when it has none.
 * The caller puts the matches file's path in front of the text.
 *
 * Faults, in this order: the value is not a JSON object; a key is not the
 * `key` of one of `rows` (the text names the key, such as `9.9`); a value is
 * not a list of strings; a list item is not the `fact` of one of `rowFacts`
 * (the text names it, such as `spell:Fireball`); a list of more than one key
 * holds a key that is not `skill:` (the text names the row key).
 */
export function matchesFault(value: unknown, rows: RefreshRow[], rowFacts: RowFact[]): string | undefined {
	void value;
	void rows;
	void rowFacts;
	throw new Error('not implemented');
}
