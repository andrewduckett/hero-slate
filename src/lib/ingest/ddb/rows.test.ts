import { describe, expect, it } from 'vitest';
import { buildRefreshReport } from './refresh';
import type { Digest } from './digest';

function digest(overrides: Partial<Digest> = {}): Digest {
	return {
		name: 'Sunny', classes: [{ name: 'Druid', level: 5 }], level: 5,
		abilities: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
		armorClass: 15, armorClassReason: null, speed: 30, initiative: 0, hitPointsMax: 30,
		limitedUses: [], spellSlots: [], spellSlotsReason: null, pactMagic: null, pactMagicReason: null,
		skills: [], actions: [], spells: [], spellcasting: [],
		...overrides
	};
}

const saved = (sections: unknown[]) => ({ name: 'Sunny', sections });

describe('refresh report rows', () => {
	it('keeps digest row facts in kind and digest order with their readable numbers', () => {
		const report = buildRefreshReport(saved([]), digest({
			actions: [
				{ name: 'Warhammer', source: 'weapon', activation: 'action', toHit: 9, toHitReason: null, damage: '1d8+6', damageReason: null, saveDc: null, saveDcReason: null, saveAbility: null },
				{ name: 'Unarmed Strike', source: 'weapon', activation: 'action', toHit: null, toHitReason: null, damage: null, damageReason: 'damage cannot be read', saveDc: null, saveDcReason: null, saveAbility: null }
			],
			spells: [{ name: 'Command', level: 1, concentration: false, ritual: false, saveAbility: null, ways: [
				{ source: 'class', className: 'Paladin', status: 'granted', usesSlot: true, limitedUse: null, castingAbility: 'Charisma', castingAbilityReason: null, toHit: null, toHitReason: null, damage: null, damageReason: null, healing: null, healingReason: null, saveDc: 14, saveDcReason: null },
				{ source: 'class', className: 'Paladin', status: 'prepared', usesSlot: true, limitedUse: null, castingAbility: 'Charisma', castingAbilityReason: null, toHit: null, toHitReason: null, damage: null, damageReason: null, healing: null, healingReason: null, saveDc: 15, saveDcReason: null }
			]}],
			skills: [{ name: 'Persuasion', ability: 'Charisma', proficiency: 'proficient', bonus: 6, bonusReason: null }],
			spellcasting: [{ className: 'Paladin', ability: 'Charisma', spellAttack: 7, spellAttackReason: null, saveDc: 15, saveDcReason: null }]
		}), 'sunny');

		expect(report.rowFacts).toEqual([
			{ fact: 'action:Warhammer', kind: 'action', name: 'Warhammer', toHit: 9, damage: '1d8+6' },
			{ fact: 'action:Unarmed Strike', kind: 'action', name: 'Unarmed Strike', damage: null, reasons: { damage: 'damage cannot be read' } },
			{ fact: 'spell:Command', kind: 'spell', name: 'Command', saveDc: 14 },
			{ fact: 'skill:Persuasion', kind: 'skill', name: 'Persuasion', bonus: 6 },
			{ fact: 'spellcasting:Paladin', kind: 'spellcasting', name: 'Paladin', toHit: 7, saveDc: 15 }
		]);
	});

	it('lists only rendered rows in render order and suggests a unique title match', () => {
		const report = buildRefreshReport(saved([
			{ title: 'Your Turn', rows: [
				{ title: '🔨 Warhammer', body: 'Hit [[d20+8]] for [[1d8+5]]' },
				{ title: 'Blank', body: '' },
				{ body: 'A prompt with no title' }
			] },
			{ title: 'Strengths', rows: [{ title: '👀 Spotting Things', body: 'Look around' }] }
		]), digest({
			actions: [{ name: 'Warhammer', source: 'weapon', activation: 'action', toHit: 9, toHitReason: null, damage: '1d8+6', damageReason: null, saveDc: null, saveDcReason: null, saveAbility: null }]
		}), 'sunny');
		expect(report.rows.map((row) => [row.key, row.section, row.title, row.suggested])).toEqual([
			['1.1', 'Your Turn', '🔨 Warhammer', ['action:Warhammer']],
			['1.2', 'Your Turn', undefined, []],
			['2.1', 'Strengths', '👀 Spotting Things', []]
		]);
		expect(report.rows[0].pills).toEqual([
			{ text: '[[d20+8]]', form: 'toHit', status: 'differs', dndBeyond: 9, suggested: '[[d20+9]]' },
			{ text: '[[1d8+5]]', form: 'dice', status: 'differs', dndBeyond: '1d8+6', suggested: '[[1d8+6]]' }
		]);
	});

	it('uses confirmed matches and reports unresolved, irregular and ambiguous pills', () => {
		const report = buildRefreshReport(saved([{ title: 'Your Turn', rows: [
			{ title: '👀 Spotting Things', body: 'Check [[+6]] and [[DC16 Con]]' },
			{ title: 'Cast a Spell', body: 'Cast [[2d6+4]]' },
			{ title: 'Royal Voice', body: 'Speak [[+6]]' }
		] }]), digest({
			skills: [
				{ name: 'Persuasion', ability: 'Charisma', proficiency: 'proficient', bonus: 6, bonusReason: null },
				{ name: 'Intimidation', ability: 'Charisma', proficiency: 'proficient', bonus: 7, bonusReason: null }
			],
			spellcasting: [{ className: 'Druid', ability: 'Wisdom', spellAttack: 7, spellAttackReason: null, saveDc: 15, saveDcReason: null }]
		}), 'sunny', {
			'1.1': ['skill:Persuasion'],
			'1.2': ['spellcasting:Druid'],
			'1.3': ['skill:Persuasion', 'skill:Intimidation']
		});
		expect(report.rows).toHaveLength(3);
		expect(report.rows[0].match).toEqual(['skill:Persuasion']);
		expect(report.rows[0].pills).toEqual([
			{ text: '[[+6]]', form: 'bonus', status: 'same', dndBeyond: 6 },
			{ text: '[[DC16 Con]]', form: 'other', status: 'not-checked', why: 'irregular' }
		]);
		expect(report.rows[1].suggested).toEqual(['spellcasting:Druid']);
		expect(report.rows[1].pills[0]).toMatchObject({ status: 'not-checked', why: 'no-number' });
		expect(report.rows[2].pills[0]).toMatchObject({
			status: 'not-checked', why: 'skills-differ',
			bonuses: [{ name: 'Persuasion', bonus: 6 }, { name: 'Intimidation', bonus: 7 }]
		});
	});
});
