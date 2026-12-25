import { describe, expect, it } from 'vitest';
import { buildRefreshReport } from './refresh';
import type { Digest } from './digest';

function makeDigest(overrides: Partial<Digest> = {}): Digest {
	return {
		name: 'Sunny',
		classes: [],
		level: 8,
		abilities: { strength: 10, dexterity: 12, constitution: 14, intelligence: 8, wisdom: 20, charisma: 11 },
		armorClass: 15,
		armorClassReason: null,
		speed: 30,
		initiative: 2,
		hitPointsMax: 60,
		limitedUses: [],
		spellSlots: [],
		spellSlotsReason: null,
		pactMagic: null,
		pactMagicReason: null,
		skills: [],
		actions: [],
		spells: [],
		spellcasting: [],
		...overrides
	};
}

describe('buildRefreshReport', () => {
	it('lists rendered entries in saved order and keeps only one duplicate pool id', () => {
		const saved = {
			name: 'Sunny', level: 7, hitPoints: { max: 52 },
			abilities: [{ label: 'Strength', value: 10 }, { label: 'Wisdom', value: 20 }],
			combat: [{ label: 'Armor Class', value: 15 }, { label: 'Initiative', value: '+2' }],
			pools: [
				{ id: 'wild-shape', label: 'Wild Shape', max: 3 },
				{ id: 'wild-shape', label: 'Duplicate', max: 4 }
			]
		};
		const report = buildRefreshReport(saved, makeDigest(), 'sunny');
		expect(report.id).toBe('sunny');
		expect(report.entries.map((entry) => [entry.block, entry.label, entry.id])).toEqual([
			['level', undefined, undefined], ['hitPoints', undefined, undefined],
			['abilities', 'Strength', undefined], ['abilities', 'Wisdom', undefined],
			['combat', 'Armor Class', undefined], ['combat', 'Initiative', undefined],
			['pools', 'Wild Shape', 'wild-shape']
		]);
	});

	it('reports saved values, matching, status, and readable facts without calculating values', () => {
		const report = buildRefreshReport({
			name: 'Sunny', level: 7, abilities: [{ label: 'Wisdom', value: 20 }],
			combat: [{ label: 'Initiative', value: '+2' }],
			pools: [{ id: 'spell-slots-1', label: '1st Level', max: 4 }]
		}, makeDigest({
			limitedUses: [{ name: 'Wild Shape', max: 2, reset: 'short rest' } as never],
			spellSlots: [{ level: 1, slots: 4 }]
		}), 'sunny');
		expect(report.entries[0]).toMatchObject({ block: 'level', saved: 7, fact: 'level', dndBeyond: 8, status: 'differs' });
		expect(report.entries[1]).toMatchObject({ block: 'abilities', label: 'Wisdom', fact: 'ability:wisdom', status: 'same' });
		expect(report.entries[2]).toMatchObject({ block: 'combat', label: 'Initiative', saved: '+2', status: 'same' });
		expect(report.entries[3]).toMatchObject({ fact: null, dndBeyond: null, status: 'no-match' });
		expect(report.facts.find((fact) => fact.fact === 'ability:wisdom')).toMatchObject({ name: 'Wisdom', value: 20 });
		expect(report.facts.find((fact) => fact.fact === 'limitedUse:Wild Shape')).toMatchObject({ reset: 'short rest' });
	});

	it('distinguishes unknown facts from slots and pact pools no longer shown', () => {
		const report = buildRefreshReport({
			name: 'Sunny',
			combat: [{ label: 'Armor Class', value: 15 }],
			pools: [{ id: 'slots-3', label: 'L3 Slots', max: 2 }, { id: 'pact', label: 'Pact Slots', max: 2 }, { id: 'slots-1', label: 'L1 Slots', max: 4 }]
		}, makeDigest({
			armorClass: null,
			armorClassReason: 'Armor Class could not be read',
			spellSlots: null,
			spellSlotsReason: 'Spell slots could not be read'
		}), 'sunny');
		expect(report.entries.find((entry) => entry.block === 'combat')).toMatchObject({ fact: 'armorClass', status: 'unknown', reason: 'Armor Class could not be read' });
		expect(report.entries.find((entry) => entry.id === 'slots-1')).toMatchObject({ fact: 'slots:1', status: 'unknown', reason: 'Spell slots could not be read' });
		expect(report.facts.find((fact) => fact.fact === 'slots')).toMatchObject({ value: null, reason: 'Spell slots could not be read' });
	});

	it('marks known missing slot levels and absent pact magic as not shown', () => {
		const report = buildRefreshReport({
			name: 'Sunny',
			pools: [{ id: 'slots-3', label: 'L3 Slots', max: 2 }, { id: 'pact', label: 'Pact Slots', max: 2 }]
		}, makeDigest({ spellSlots: [{ level: 1, slots: 4 }] }), 'sunny');
		expect(report.entries).toEqual(expect.arrayContaining([
			expect.objectContaining({ id: 'slots-3', fact: 'slots:3', status: 'not-shown' }),
			expect.objectContaining({ id: 'pact', fact: 'pactMagic', status: 'not-shown' })
		]));
		expect(report.facts.map((fact) => fact.fact)).toContain('slots:1');
		expect(report.facts.map((fact) => fact.fact)).not.toContain('pactMagic');
	});

	it('reports known unmatched pools in fact order and omits unknown slot pools', () => {
		const report = buildRefreshReport({ name: 'Sunny', pools: [{ id: 'one', label: 'L1 Slots', max: 4 }] }, makeDigest({
			limitedUses: [{ name: 'Wild Shape', max: 2, reset: null } as never],
			spellSlots: [{ level: 1, slots: 4 }, { level: 2, slots: 2 }]
	}), 'sunny');
		expect(report.newPools).toEqual(['limitedUse:Wild Shape', 'slots:2']);
		expect(report.entries[0]).toMatchObject({ id: 'one', fact: 'slots:1', dndBeyond: 4, status: 'same' });
		expect(report.facts.filter((fact) => fact.fact.startsWith('slots:'))).toMatchObject([{ fact: 'slots:1', value: 4 }, { fact: 'slots:2', value: 2 }]);
	});

	it('lists no slot pool as new when the digest cannot read spell slots', () => {
		const report = buildRefreshReport({ name: 'Sunny' }, makeDigest({
			spellSlots: null,
			spellSlotsReason: 'Spell slots could not be read'
		}), 'sunny');
		expect(report.newPools.filter((fact) => fact === 'slots' || fact.startsWith('slots:'))).toEqual([]);
	});
});
