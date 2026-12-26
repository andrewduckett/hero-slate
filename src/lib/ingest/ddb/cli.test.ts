import { describe, it, expect } from 'vitest';
import { run, type CliDeps } from './cli';
import type { DdbFetchLike, DdbHttpResponse } from './fetch';

function character(overrides: Record<string, unknown> = {}) {
	return {
		data: {
			name: 'Test Hero',
			classes: [{ level: 6, definition: { name: 'Monk' }, subclassDefinition: null }],
			stats: [
				{ id: 1, value: 10 },
				{ id: 2, value: 10 },
				{ id: 3, value: 10 },
				{ id: 4, value: 10 },
				{ id: 5, value: 10 },
				{ id: 6, value: 10 }
			],
			bonusStats: null,
			overrideStats: null,
			baseHitPoints: 10,
			bonusHitPoints: null,
			overrideHitPoints: null,
			modifiers: { race: [], class: [], background: [], item: [], feat: [], condition: [] },
			inventory: [],
			race: { weightSpeeds: { normal: { walk: 30 } } },
			characterValues: [],
			...overrides
		}
	};
}

function res(opts: { status?: number; body?: string }): DdbHttpResponse {
	const { status = 200, body = '' } = opts;
	return { status, text: async () => body };
}

function fetchReturning(response: DdbHttpResponse): DdbFetchLike {
	return async () => response;
}

const VALID_DRAFT = ['name: Test Hero', 'level: 6', 'class: Druid', 'color: forest'].join('\n');

const INVALID_DRAFT = 'level: 6';

function fakeDeps(
	overrides: Partial<CliDeps> = {}
): CliDeps & { writes: Record<string, string>; replaced: Record<string, string> } {
	const writes: Record<string, string> = {};
	const replaced: Record<string, string> = {};
	return {
		readFile: () => VALID_DRAFT,
		exists: () => false,
		writeFile: (path: string, content: string) => {
			writes[path] = content;
		},
		replaceFile: (path: string, content: string) => {
			replaced[path] = content;
		},
		fetchFn: async () => {
			throw new Error('fetchFn not stubbed for this test');
		},
		writes,
		replaced,
		...overrides
	};
}

describe('cli run — digest', () => {
	it('prints the digest JSON on success and exits 0', async () => {
		const deps = fakeDeps({ fetchFn: fetchReturning(res({ body: JSON.stringify(character()) })) });

		const result = await run(['digest', '154922980'], deps);

		expect(result.exitCode).toBe(0);
		expect(() => JSON.parse(result.stdout)).not.toThrow();
		const parsed = JSON.parse(result.stdout);
		expect(parsed.name).toBe('Test Hero');
	});

	it('reports the canonical sheet URL for a bare id', async () => {
		const deps = fakeDeps({ fetchFn: fetchReturning(res({ body: JSON.stringify(character()) })) });

		const result = await run(['digest', '154922980'], deps);

		expect(JSON.parse(result.stdout).sheetUrl).toBe('https://www.dndbeyond.com/characters/154922980');
	});

	it('reports the canonical sheet URL for a reference with a trailing path segment and query string', async () => {
		const deps = fakeDeps({ fetchFn: fetchReturning(res({ body: JSON.stringify(character()) })) });

		const result = await run(['digest', 'https://dndbeyond.com/characters/154922980/builder?tab=spells'], deps);

		expect(JSON.parse(result.stdout).sheetUrl).toBe('https://www.dndbeyond.com/characters/154922980');
	});

	it('prints nothing on stdout for an unreadable reference, and exits 4', async () => {
		const deps = fakeDeps();
		const result = await run(['digest', 'not-a-reference!'], deps);
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
	});

	it('exits 2 with nothing on stdout for a private character', async () => {
		const deps = fakeDeps({ fetchFn: fetchReturning(res({ status: 403 })) });
		const result = await run(['digest', '154922980'], deps);
		expect(result.exitCode).toBe(2);
		expect(result.stdout).toBe('');
	});

	it('exits 4 with nothing on stdout for a missing character', async () => {
		const deps = fakeDeps({ fetchFn: fetchReturning(res({ status: 404 })) });
		const result = await run(['digest', '154922980'], deps);
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
	});

	it('exits 5 with nothing on stdout for an unreadable response shape', async () => {
		const deps = fakeDeps({ fetchFn: fetchReturning(res({ body: JSON.stringify({ data: {} }) })) });
		const result = await run(['digest', '154922980'], deps);
		expect(result.exitCode).toBe(5);
		expect(result.stdout).toBe('');
	});
});

describe('cli run — preview', () => {
	it('exits 1 on a draft error and does not draw', async () => {
		const deps = fakeDeps({ readFile: () => INVALID_DRAFT });
		const result = await run(['preview', '.workspace/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(1);
		expect(result.stdout).toBe('');
	});

	it('exits 3 when the target already exists, and does not draw', async () => {
		const deps = fakeDeps({ exists: () => true });
		const result = await run(['preview', '.workspace/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(3);
		expect(result.stdout).toBe('');
	});

	it('names the existing file and the edit flag when the target already exists', async () => {
		const deps = fakeDeps({ exists: () => true });
		const result = await run(['preview', '.workspace/test-hero.yaml'], deps);
		expect(result.stderr).toBe('static/characters/test-hero.yaml already exists; pass --edit to change an existing sheet');
	});

	it('draws the preview when there are no errors and the target does not exist', async () => {
		const deps = fakeDeps();
		const result = await run(['preview', '.workspace/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(0);
		expect(result.stdout).toContain('Test Hero');
	});

	it('adds cross-check warnings with --digest', async () => {
		const digestJson = JSON.stringify({
			name: 'Test Hero',
			classes: [],
			level: 9,
			abilities: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
			armorClass: null,
			armorClassReason: null,
			speed: 30,
			initiative: 0,
			hitPointsMax: 10
		});
		const deps = fakeDeps({
			readFile: (path: string) => (path.endsWith('.yaml') ? VALID_DRAFT : digestJson)
		});
		const result = await run(['preview', '.workspace/test-hero.yaml', '--digest', '.workspace/test-hero.digest.json'], deps);
		expect(result.exitCode).toBe(0);
		expect(result.stdout).toMatch(/level/i);
	});
});

/** A file system holding exactly these files, by path. */
function filesDeps(files: Record<string, string>, overrides: Partial<CliDeps> = {}) {
	return fakeDeps({
		readFile: (path: string) => {
			if (!(path in files)) throw new Error(`ENOENT: ${path}`);
			return files[path];
		},
		exists: (path: string) => path in files,
		...overrides
	});
}

describe('cli run — preview --edit', () => {
	it('exits 6 without drawing when the saved file does not exist', async () => {
		const deps = filesDeps({ '.workspace/edit/nobody.yaml': VALID_DRAFT });
		const result = await run(['preview', '.workspace/edit/nobody.yaml', '--edit'], deps);
		expect(result).toEqual({
			exitCode: 6,
			stdout: '',
			stderr: 'static/characters/nobody.yaml does not exist; edit mode changes an existing sheet'
		});
	});

	it('exits 1 without drawing when the draft has an error', async () => {
		const deps = filesDeps({ 'static/characters/sunny.yaml': VALID_DRAFT, '.workspace/edit/sunny.yaml': INVALID_DRAFT });
		const result = await run(['preview', '.workspace/edit/sunny.yaml', '--edit'], deps);
		expect(result.exitCode).toBe(1);
		expect(result.stdout).toBe('');
	});

	it.each([
		['empty', ''],
		['not parseable YAML', 'name: [unclosed'],
		['not a mapping', '- a list\n- not a sheet\n']
	])('compares against an empty sheet and warns when the saved file is %s', async (_, saved) => {
		const deps = filesDeps({ 'static/characters/sunny.yaml': saved, '.workspace/edit/sunny.yaml': 'name: Test Hero' });
		const result = await run(['preview', '.workspace/edit/sunny.yaml', '--edit'], deps);
		expect(result.exitCode).toBe(0);
		expect(result.stdout).toContain('Changes:\n  - added name: "Test Hero"');
		expect(result.stdout).toContain(
			'  - static/characters/sunny.yaml is not a readable character file, so the change list compares the draft with an empty sheet'
		);
	});

	it('prints the drawing, then the change list, then every warning in order', async () => {
		const saved = ['# keep me', 'name: Test Hero', 'level: 6', 'pools:', '  - id: wild-shape', '    label: Wild Shape', '    max: 3'].join('\n');
		const draft = ['name: Test Hero', 'level: 7', 'color: plum', 'pools:', '  - id: wildshape', '    label: Wild Shape', '    max: 3'].join('\n');
		const digest = JSON.stringify({
			name: 'Test Hero',
			classes: [],
			level: 9,
			abilities: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
			armorClass: null,
			armorClassReason: null,
			speed: 30,
			initiative: 0,
			hitPointsMax: 10
		});
		const deps = filesDeps({
			'static/characters/sunny.yaml': saved,
			'.workspace/edit/sunny.yaml': draft,
			'.workspace/sunny.digest.json': digest
		});

		const result = await run(['preview', '.workspace/edit/sunny.yaml', '--edit', '--digest', '.workspace/sunny.digest.json'], deps);

		expect(result.exitCode).toBe(0);
		const [drawing, rest] = result.stdout.split('\n\nChanges:\n');
		expect(drawing).toContain('Test Hero');
		const [changes, warnings] = rest.split('\n\nWarnings:\n');
		expect(changes.split('\n')).toEqual([
			'  - changed level: 6 → 7',
			'  - removed pool wild-shape',
			'  - added pool wildshape',
			'  - added color: "plum"'
		]);
		const warningPatterns = [/color "plum"/, /level/i, /pool id "wild-shape" is gone/, /comment "# keep me" is missing/];
		expect(warnings.split('\n').map((line, i) => warningPatterns[i]?.test(line))).toEqual([true, true, true, true]);
	});
});

describe('cli run — write', () => {
	it('exits 1 on a draft error and writes nothing', async () => {
		const deps = fakeDeps({ readFile: () => INVALID_DRAFT });
		const result = await run(['write', '.workspace/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(1);
		expect(Object.keys(deps.writes)).toHaveLength(0);
	});

	it('exits 3 when the target already exists, and writes nothing', async () => {
		const deps = fakeDeps({ exists: () => true });
		const result = await run(['write', '.workspace/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(3);
		expect(Object.keys(deps.writes)).toHaveLength(0);
	});

	it('names the existing file and the edit flag when the target already exists', async () => {
		const deps = fakeDeps({ exists: () => true });
		const result = await run(['write', '.workspace/test-hero.yaml'], deps);
		expect(result.stderr).toBe('static/characters/test-hero.yaml already exists; pass --edit to change an existing sheet');
	});

	it('takes the id from the base name, ignoring the draft directory', async () => {
		const deps = fakeDeps();
		const result = await run(['write', '.workspace/nested/dir/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(0);
		expect(deps.writes['static/characters/test-hero.yaml']).toBe(VALID_DRAFT);
	});

	it('refuses a file name outside the id grammar, such as Test-Hero.yaml', async () => {
		const deps = fakeDeps({ readFile: () => 'name: Test Hero' });
		const result = await run(['write', '.workspace/Test-Hero.yaml'], deps);
		expect(result.exitCode).toBe(1);
		expect(Object.keys(deps.writes)).toHaveLength(0);
	});

	it('writes the draft byte for byte', async () => {
		const deps = fakeDeps();
		await run(['write', '.workspace/test-hero.yaml'], deps);
		expect(deps.writes['static/characters/test-hero.yaml']).toBe(VALID_DRAFT);
	});

	it('exits 3 when the write itself refuses an existing file (a race with the check)', async () => {
		const deps = fakeDeps({
			writeFile: () => {
				throw new Error('EEXIST');
			}
		});
		const result = await run(['write', '.workspace/test-hero.yaml'], deps);
		expect(result.exitCode).toBe(3);
	});
});

describe('cli run — refresh', () => {
	const saved = ['name: Sunny', 'level: 7', 'hitPoints:', '  max: 52', 'abilities:', '  - label: Wisdom', '    value: 20'].join('\n');
	const digestJson = JSON.stringify({
		name: 'Sunny', classes: [], level: 8,
		abilities: { strength: 10, dexterity: 12, constitution: 14, intelligence: 8, wisdom: 20, charisma: 11 },
		armorClass: 15, armorClassReason: null, speed: 30, initiative: 2, hitPointsMax: 60,
		limitedUses: [], spellSlots: [], spellSlotsReason: null, pactMagic: null, pactMagicReason: null,
		skills: [], actions: [], spells: [], spellcasting: []
	});

	it('prints a JSON report with exit 0 and does not change character files', async () => {
		const characterFiles = { 'static/characters/sunny.yaml': saved };
		const deps = filesDeps({ ...characterFiles, '.workspace/sunny.digest.json': digestJson });
		const before = { ...characterFiles };
		const result = await run(['refresh', 'sunny', '--digest', '.workspace/sunny.digest.json'], deps);
		expect(result.exitCode).toBe(0);
		expect(() => JSON.parse(result.stdout)).not.toThrow();
		expect(JSON.parse(result.stdout).id).toBe('sunny');
		expect(deps.writes).toEqual({});
		expect(deps.replaced).toEqual({});
		expect(characterFiles).toEqual(before);
	});

	it('prints the confirmed row match from a matches file without changing either input', async () => {
		const savedWithRow = [
			'name: Sunny', 'level: 7', 'sections:', '  - title: Your Turn', '    rows:',
			'      - title: 👀 Spotting Things', '        body: "Notice [[+5]]"'
		].join('\n');
		const digestWithSkill = JSON.stringify({
			...JSON.parse(digestJson),
			skills: [{ name: 'Perception', ability: 'Wisdom', proficiency: 'proficient', bonus: 6, bonusReason: null }]
		});
		const files = {
			'static/characters/sunny.yaml': savedWithRow,
			'.workspace/x.digest.json': digestWithSkill,
			'.workspace/edit/sunny.matches.json': '{"1.1": ["skill:Perception"]}'
		};
		const deps = filesDeps(files);
		const before = { ...files };
		const result = await run([
			'refresh', 'sunny', '--digest', '.workspace/x.digest.json', '--matches', '.workspace/edit/sunny.matches.json'
		], deps);
		expect(result.exitCode).toBe(0);
		expect(JSON.parse(result.stdout).rows[0]).toMatchObject({
			key: '1.1', title: '👀 Spotting Things', match: ['skill:Perception']
		});
		expect(files).toEqual(before);
		expect(deps.writes).toEqual({});
		expect(deps.replaced).toEqual({});
	});

	it('checks for a digest argument first and prints no stdout on failure', async () => {
		const deps = filesDeps({ 'static/characters/sunny.yaml': saved });
		const result = await run(['refresh', 'sunny'], deps);
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('--digest');
	});

	it('checks for a matches file argument and prints no stdout on failure', async () => {
		const deps = filesDeps({
			'static/characters/sunny.yaml': saved,
			'.workspace/x.digest.json': digestJson
		});
		const result = await run(['refresh', 'sunny', '--digest', '.workspace/x.digest.json', '--matches'], deps);
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('--matches');
	});

	it.each([
		['--matches', ['refresh', 'nobody', '--matches', '--digest', '.workspace/x.digest.json']],
		['--digest', ['refresh', 'nobody', '--digest', '--matches', '.workspace/edit/nobody.matches.json']]
	])('exits 4 before any file check when %s is followed by the other flag', async (flag, args) => {
		let checks = 0;
		const deps = filesDeps({ '.workspace/x.digest.json': digestJson });
		const result = await run(args, { ...deps, exists: (path) => (checks++, deps.exists(path)) });
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain(flag);
		expect(checks).toBe(0);
	});

	it('rejects a matches file that names a row absent from the report', async () => {
		const deps = filesDeps({
			'static/characters/sunny.yaml': saved,
			'.workspace/x.digest.json': digestJson,
			'.workspace/edit/sunny.matches.json': '{"9.9": []}'
		});
		const result = await run([
			'refresh', 'sunny', '--digest', '.workspace/x.digest.json', '--matches', '.workspace/edit/sunny.matches.json'
		], deps);
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('.workspace/edit/sunny.matches.json');
		expect(result.stderr).toContain('9.9');
	});

	describe('code 4 for each matches-file fault', () => {
		const savedWithRows = [
			'name: Gimdak', 'level: 7', 'sections:', '  - title: Your Turn', '    rows:',
			'      - title: 🔨 Warhammer', '        body: "Smash! [[d20+8]] to hit"',
			'      - title: 👑 Royal Voice', '        body: "Speak [[+6]]"'
		].join('\n');
		const digestWithItems = JSON.stringify({
			...JSON.parse(digestJson),
			actions: [{ name: 'Warhammer', source: 'weapon', activation: 'action', toHit: 9, toHitReason: null, damage: '1d8+6', damageReason: null, saveDc: null, saveDcReason: null, saveAbility: null }],
			skills: [
				{ name: 'Athletics', ability: 'Strength', proficiency: 'proficient', bonus: 7, bonusReason: null },
				{ name: 'Persuasion', ability: 'Charisma', proficiency: 'proficient', bonus: 6, bonusReason: null }
			]
		});
		const matchesPath = '.workspace/edit/gimdak.matches.json';

		async function refreshWith(matches: string | undefined) {
			const files: Record<string, string> = {
				'static/characters/gimdak.yaml': savedWithRows,
				'.workspace/gimdak.digest.json': digestWithItems
			};
			if (matches !== undefined) files[matchesPath] = matches;
			return run(['refresh', 'gimdak', '--digest', '.workspace/gimdak.digest.json', '--matches', matchesPath], filesDeps(files));
		}

		it.each([
			['the file is missing', undefined, []],
			['the file is not JSON', '{"1.1": [', []],
			['the JSON is a list', '[["action:Warhammer"]]', []],
			['a value is not a list of strings', '{"1.1": "action:Warhammer"}', ['1.1']],
			['a list holds a key that is not a row fact', '{"1.1": ["spell:Fireball"]}', ['spell:Fireball']],
			['a list of two holds a key that is not a skill', '{"1.1": ["action:Warhammer", "skill:Athletics"]}', ['1.1']]
		])('exits 4 when %s, names the matches file and prints no stdout', async (_case, matches, named) => {
			const result = await refreshWith(matches);
			expect(result.exitCode).toBe(4);
			expect(result.stdout).toBe('');
			expect(result.stderr).toContain(matchesPath);
			for (const text of named) expect(result.stderr).toContain(text);
		});

		it.each(['actions', 'spells', 'skills', 'spellcasting', 'classes'])(
			'exits 4 and names the digest file when its %s is not a list',
			async (field) => {
				const files = {
					'static/characters/gimdak.yaml': savedWithRows,
					'.workspace/gimdak.digest.json': JSON.stringify({ ...JSON.parse(digestJson), [field]: {} })
				};
				const result = await run(['refresh', 'gimdak', '--digest', '.workspace/gimdak.digest.json'], filesDeps(files));
				expect(result.exitCode).toBe(4);
				expect(result.stdout).toBe('');
				expect(result.stderr).toContain('.workspace/gimdak.digest.json');
			}
		);

		it('reads an absent row list in the digest as empty', async () => {
			const { actions: _a, spells: _s, skills: _k, spellcasting: _c, classes: _l, ...rest } = JSON.parse(digestJson);
			const files = {
				'static/characters/gimdak.yaml': savedWithRows,
				'.workspace/gimdak.digest.json': JSON.stringify(rest)
			};
			const result = await run(['refresh', 'gimdak', '--digest', '.workspace/gimdak.digest.json'], filesDeps(files));
			expect(result.exitCode).toBe(0);
			const report = JSON.parse(result.stdout);
			expect(report.rowFacts).toEqual([]);
			expect(report.rows.map((row: { key: string }) => row.key)).toEqual(['1.1', '1.2']);
		});
	});

	it.each(['manifest', '../secrets'])('rejects id %s before checking or reading files', async (id) => {
		let reads = 0;
		let checks = 0;
		const deps = fakeDeps({
			readFile: () => { reads += 1; return saved; },
			exists: () => { checks += 1; return false; }
		});
		const result = await run(['refresh', id, '--digest', '.workspace/x.digest.json'], deps);
		expect(result.exitCode).toBe(7);
		expect(result.stdout).toBe('');
		expect(result.stderr).toMatch(/manifest|grammar/i);
		expect(reads).toBe(0);
		expect(checks).toBe(0);
	});

	it('names a missing saved character and exits 6', async () => {
		const result = await run(['refresh', 'nobody', '--digest', '.workspace/x.digest.json'], filesDeps({}));
		expect(result.exitCode).toBe(6);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('static/characters/nobody.yaml');
	});

	it('rejects an unreadable saved file with code 7 before reading the digest', async () => {
		let digestRead = false;
		const deps = filesDeps({
			'static/characters/sunny.yaml': 'level: 6',
			'.workspace/x.digest.json': digestJson
		}, { readFile: (path) => {
				if (path.endsWith('.digest.json')) digestRead = true;
				return path === 'static/characters/sunny.yaml' ? 'level: 6' : digestJson;
			} });
		const result = await run(['refresh', 'sunny', '--digest', '.workspace/x.digest.json'], deps);
		expect(result.exitCode).toBe(7);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('static/characters/sunny.yaml');
		expect(digestRead).toBe(false);
	});

	it.each(['missing', 'not-json'])('names a digest file that is %s and exits 4', async (kind) => {
		const files = { 'static/characters/sunny.yaml': saved };
		if (kind === 'not-json') Object.assign(files, { '.workspace/x.digest.json': 'not JSON' });
		const result = await run(['refresh', 'sunny', '--digest', '.workspace/x.digest.json'], filesDeps(files));
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('.workspace/x.digest.json');
	});

	it.each([
		['a raw D&D Beyond response', JSON.stringify({ data: { name: 'Sunny' } })],
		['a digest with a broken limitedUses', JSON.stringify({ ...JSON.parse(digestJson), limitedUses: {} })]
	])('names a digest file that holds %s and exits 4', async (_kind, text) => {
		const files = { 'static/characters/sunny.yaml': saved, '.workspace/x.digest.json': text };
		const result = await run(['refresh', 'sunny', '--digest', '.workspace/x.digest.json'], filesDeps(files));
		expect(result.exitCode).toBe(4);
		expect(result.stdout).toBe('');
		expect(result.stderr).toContain('.workspace/x.digest.json');
	});

	it('keeps code 7 exclusive to refresh', async () => {
		const digest = await run(['digest', 'not-a-reference!'], fakeDeps());
		const preview = await run(['preview', '.workspace/test-hero.yaml'], fakeDeps());
		const write = await run(['write', '.workspace/test-hero.yaml'], fakeDeps());
		expect([digest.exitCode, preview.exitCode, write.exitCode]).not.toContain(7);
	});
});

describe('cli run — write --edit', () => {
	it('exits 6 and writes nothing when the saved file does not exist', async () => {
		const deps = filesDeps({ '.workspace/edit/nobody.yaml': VALID_DRAFT });
		const result = await run(['write', '.workspace/edit/nobody.yaml', '--edit'], deps);
		expect(result.exitCode).toBe(6);
		expect({ ...deps.writes, ...deps.replaced }).toEqual({});
	});

	it('replaces only the saved file with exactly the draft bytes, and exits 0', async () => {
		const draft = `${VALID_DRAFT}\n# kept\n`;
		const deps = filesDeps({ 'static/characters/test-hero.yaml': VALID_DRAFT, '.workspace/edit/test-hero.yaml': draft });
		const result = await run(['write', '.workspace/edit/test-hero.yaml', '--edit'], deps);
		expect(result.exitCode).toBe(0);
		expect(deps.replaced).toEqual({ 'static/characters/test-hero.yaml': draft });
		expect(deps.writes).toEqual({});
	});

	it('exits 1 and leaves the character manifest unchanged for a draft named manifest.yaml', async () => {
		const deps = filesDeps({
			'static/characters/manifest.yaml': 'characters:\n  - sunny\n',
			'.workspace/edit/manifest.yaml': VALID_DRAFT
		});
		const result = await run(['write', '.workspace/edit/manifest.yaml', '--edit'], deps);
		expect(result.exitCode).toBe(1);
		expect({ ...deps.writes, ...deps.replaced }).toEqual({});
	});

	it('exits 1 and leaves the saved file unchanged when the draft has an error', async () => {
		const deps = filesDeps({
			'static/characters/test-hero.yaml': VALID_DRAFT,
			'.workspace/edit/test-hero.yaml': INVALID_DRAFT
		});
		const result = await run(['write', '.workspace/edit/test-hero.yaml', '--edit'], deps);
		expect(result.exitCode).toBe(1);
		expect({ ...deps.writes, ...deps.replaced }).toEqual({});
	});
});
