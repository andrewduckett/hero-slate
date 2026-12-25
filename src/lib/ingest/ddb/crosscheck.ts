/**
 * Compare a draft's entries against a digest, and warn on a mismatch.
 *
 * Matches labels case-insensitively by the rules in `labels.ts`, so a rename
 * is the Author's right: an unrecognized label is silently skipped, as is a
 * digest fact that is `null`. Mismatches never block the preview. The name
 * is never compared.
 */
import type { AbilityKey, Digest } from './digest';
import { abilityFact, combatFact, poolFact, toNumber } from './labels';
import { validEntries } from '#lib/character/entries';
import { resolvePools } from '#lib/character/pools';

function mismatch(label: string, draftValue: number, digestValue: number): string {
	return `${label}: the draft shows ${draftValue}, but D&D Beyond says ${digestValue}`;
}

export function crosscheckDraft(draft: Record<string, unknown>, digest: Digest): string[] {
	const warnings: string[] = [];

	const level = toNumber(draft.level);
	if (level !== undefined && level !== digest.level) {
		warnings.push(mismatch('Level', level, digest.level));
	}

	for (const entry of validEntries(draft.abilities)) {
		const fact = abilityFact(entry.label);
		if (!fact) continue;
		const value = toNumber(entry.value);
		if (value === undefined) continue;
		const digestValue = digest.abilities[fact.slice('ability:'.length) as AbilityKey];
		if (value !== digestValue) {
			warnings.push(mismatch(entry.label, value, digestValue));
		}
	}

	for (const entry of validEntries(draft.combat)) {
		const fact = combatFact(entry.label);
		if (!fact) continue;
		const digestValue = digest[fact];
		if (digestValue === null) continue;
		const value = toNumber(entry.value);
		if (value === undefined) continue;
		if (value !== digestValue) {
			warnings.push(mismatch(entry.label, value, digestValue));
		}
	}

	const hitPoints = draft.hitPoints;
	if (typeof hitPoints === 'object' && hitPoints !== null && !Array.isArray(hitPoints)) {
		const max = toNumber((hitPoints as Record<string, unknown>).max);
		if (max !== undefined && max !== digest.hitPointsMax) {
			warnings.push(mismatch('Hit Points', max, digest.hitPointsMax));
		}
	}

	const limitedUses = digest.limitedUses ?? [];
	const spellSlots = digest.spellSlots ?? null;
	const pactMagic = digest.pactMagic ?? null;

	for (const pool of resolvePools(draft.pools, null)) {
		const fact = poolFact(pool.label, digest);
		if (fact === undefined) continue;

		if (fact.startsWith('limitedUse:')) {
			const name = fact.slice('limitedUse:'.length);
			const limitedUse = limitedUses.find((use) => use.name === name);
			if (limitedUse && limitedUse.max !== null && pool.max !== limitedUse.max) {
				warnings.push(mismatch(pool.label, pool.max, limitedUse.max));
			}
		} else if (fact.startsWith('slots:')) {
			if (spellSlots !== null) {
				const slotLevel = Number(fact.slice('slots:'.length));
				const digestSlots = spellSlots.find((entry) => entry.level === slotLevel)?.slots ?? 0;
				if (pool.max !== digestSlots) {
					warnings.push(mismatch(pool.label, pool.max, digestSlots));
				}
			}
		} else if (pactMagic !== null && pool.max !== pactMagic.slots) {
			warnings.push(mismatch(pool.label, pool.max, pactMagic.slots));
		}
	}

	return warnings;
}
