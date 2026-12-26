/**
 * The ingest command-line entry: `digest`, `preview`, `write`, and `refresh`.
 *
 * `run` is the pure part: it takes argv and an injected `CliDeps`, and
 * returns an outcome instead of touching the real file system, network, or
 * process. `main` is the only impure part — it wires real `fs`, `fetch`,
 * `process.argv`, and `process.exit`. Run with `vite-node` so `#lib`
 * aliases resolve the same way they do in tests (see design.md, D2 and D3).
 */
import { EXIT_CODES } from './exitCodes';
import { parseReference } from './reference';
import { fetchCharacter, type DdbFetchLike } from './fetch';
import { computeDigest, type Digest } from './digest';
import { validateDraft } from './validate';
import { crosscheckDraft } from './crosscheck';
import { renderPreview } from './preview';
import { listChanges, lostCommentWarnings, poolResetWarnings } from './changes';
import { buildRefreshReport } from './refresh';
import { buildRowFacts, buildRows, matchesFault, type RowMatches } from './rows';
import { ID_GRAMMAR, MANIFEST_ID } from '#lib/data/yaml';
import { parse as parseYaml } from 'yaml';

export interface CliDeps {
	readFile: (path: string) => string;
	exists: (path: string) => boolean;
	/** Create a new file; refuses one that already exists. */
	writeFile: (path: string, content: string) => void;
	/** Replace an existing file, for edit mode. */
	replaceFile: (path: string, content: string) => void;
	fetchFn: DdbFetchLike;
}

export interface CliOutcome {
	exitCode: number;
	stdout: string;
	stderr: string;
}

function ok(stdout: string): CliOutcome {
	return { exitCode: EXIT_CODES.success, stdout, stderr: '' };
}

function fail(exitCode: number, message: string): CliOutcome {
	return { exitCode, stdout: '', stderr: message };
}

/** The logical id a draft targets: its base file name, without directory or extension. */
function idFromDraftPath(draftPath: string): string {
	const base = draftPath.split('/').pop() ?? draftPath;
	return base.endsWith('.yaml') ? base.slice(0, -'.yaml'.length) : base;
}

function targetPath(id: string): string {
	return `static/characters/${id}.yaml`;
}

async function runDigest(reference: string, deps: CliDeps): Promise<CliOutcome> {
	const parsedReference = parseReference(reference);
	if (parsedReference.status === 'unreadable') {
		return fail(EXIT_CODES.referenceUnreadable, `"${reference}" is not a readable D&D Beyond character reference`);
	}

	const fetched = await fetchCharacter(parsedReference.id, deps.fetchFn);
	if (fetched.status === 'private') {
		return fail(EXIT_CODES.characterPrivate, fetched.message);
	}
	if (fetched.status === 'not-found') {
		return fail(EXIT_CODES.referenceUnreadable, fetched.message);
	}
	if (fetched.status === 'failed') {
		return fail(EXIT_CODES.fetchFailed, fetched.message);
	}

	const digestResult = computeDigest(fetched.body);
	if (digestResult.status === 'unreadable') {
		return fail(EXIT_CODES.fetchFailed, digestResult.message);
	}

	const sheetUrl = `https://www.dndbeyond.com/characters/${parsedReference.id}`;
	return ok(JSON.stringify({ ...digestResult.digest, sheetUrl }, null, 2));
}

function readDigestFile(path: string, deps: CliDeps): Digest {
	return JSON.parse(deps.readFile(path)) as Digest;
}

/**
 * New-character mode refuses an existing file; edit mode (`--edit`) refuses
 * a missing one. Either way the check runs before anything is drawn or
 * written, so the Author never approves a draft the write would refuse.
 */
function checkTarget(id: string, edit: boolean, deps: CliDeps): CliOutcome | undefined {
	const exists = deps.exists(targetPath(id));
	if (edit && !exists) {
		return fail(EXIT_CODES.characterMissing, `${targetPath(id)} does not exist; edit mode changes an existing sheet`);
	}
	if (!edit && exists) {
		return fail(EXIT_CODES.targetExists, `${targetPath(id)} already exists; pass --edit to change an existing sheet`);
	}
	return undefined;
}

/**
 * A saved sheet that is empty, broken or not a mapping, such as after a bad
 * hand edit, must not crash the preview that would repair it.
 */
function readSavedSheet(savedText: string): Record<string, unknown> | undefined {
	try {
		const saved: unknown = parseYaml(savedText);
		return typeof saved === 'object' && saved !== null && !Array.isArray(saved)
			? (saved as Record<string, unknown>)
			: undefined;
	} catch {
		return undefined;
	}
}

function runPreview(args: string[], deps: CliDeps): CliOutcome {
	const [draftPath, ...rest] = args;
	const digestFlagIndex = rest.indexOf('--digest');
	const digestPath = digestFlagIndex >= 0 ? rest[digestFlagIndex + 1] : undefined;
	const edit = rest.includes('--edit');

	const id = idFromDraftPath(draftPath);
	const targetProblem = checkTarget(id, edit, deps);
	if (targetProblem) return targetProblem;

	const text = deps.readFile(draftPath);
	const { errors, warnings } = validateDraft(text, id);
	if (errors.length > 0) {
		return fail(EXIT_CODES.draftHasErrors, errors.join('\n'));
	}

	const draft = parseYaml(text) as Record<string, unknown>;
	const crosscheckWarnings = digestPath !== undefined ? crosscheckDraft(draft, readDigestFile(digestPath, deps)) : [];

	const lines = [...renderPreview(draft)];
	const allWarnings = [...warnings, ...crosscheckWarnings];
	if (edit) {
		const savedText = deps.readFile(targetPath(id));
		const saved = readSavedSheet(savedText);
		if (saved === undefined) {
			allWarnings.push(
				`${targetPath(id)} is not a readable character file, so the change list compares the draft with an empty sheet`
			);
		}
		lines.push('', 'Changes:', ...listChanges(saved ?? {}, draft));
		allWarnings.push(...poolResetWarnings(saved ?? {}, draft), ...lostCommentWarnings(savedText, text));
	}
	if (allWarnings.length > 0) {
		lines.push('', 'Warnings:', ...allWarnings.map((w) => `  - ${w}`));
	}

	return ok(lines.join('\n'));
}

function runWrite(args: string[], deps: CliDeps): CliOutcome {
	const [draftPath, ...rest] = args;
	const edit = rest.includes('--edit');
	const id = idFromDraftPath(draftPath);

	const targetProblem = checkTarget(id, edit, deps);
	if (targetProblem) return targetProblem;

	const text = deps.readFile(draftPath);
	const { errors } = validateDraft(text, id);
	if (errors.length > 0) {
		return fail(EXIT_CODES.draftHasErrors, errors.join('\n'));
	}

	if (edit) {
		deps.replaceFile(targetPath(id), text);
		return ok(targetPath(id));
	}

	try {
		deps.writeFile(targetPath(id), text);
	} catch {
		return fail(EXIT_CODES.targetExists, `${targetPath(id)} appeared before the write; refusing to replace it`);
	}

	return ok(targetPath(id));
}

/**
 * `refresh <id> --digest <file> [--matches <file>]`: print the refresh report
 * of `static/characters/<id>.yaml` against the digest file, as JSON. The
 * matches file holds the row matches the Author confirmed.
 *
 * Read-only: it never calls `writeFile` or `replaceFile`. It checks in this
 * order and stops at the first failure, with nothing on standard output
 * (#41 design.md D-4; section-row-refresh design.md D-6):
 * 1. no `--digest`, `--digest` with no value, or `--matches` with no value:
 *    exit 4, with a usage message;
 * 2. the id is `manifest` or outside the id grammar: exit 7, before any
 *    `exists` or `readFile` call;
 * 3. the saved file is missing: exit 6, naming it;
 * 4. the saved file is not a mapping or fails draft validation: exit 7, with
 *    `static/characters/<id>.yaml is not a readable character file`, then
 *    each error;
 * 5. the digest file is missing, not JSON, or not a digest: exit 4, naming it.
 *    A digest's `actions`, `spells`, `skills`, `spellcasting` and `classes`
 *    must each be a list or absent;
 * 6. a `--matches` file is missing, not JSON, or breaks a rule of the
 *    matches file (`matchesFault`, against the rows and row facts of this
 *    saved file and digest): exit 4, as `<file>: <fault>`.
 */
function isMapping(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isListOrAbsent(value: unknown): boolean {
	return value === undefined || value === null || Array.isArray(value);
}

/** The shape `buildRefreshReport` reads without throwing, so another JSON file, such as a raw D&D Beyond response, fails with exit 4. */
function isDigestShape(value: unknown): value is Digest {
	return (
		isMapping(value) &&
		isMapping(value.abilities) &&
		[value.limitedUses, value.spellSlots, value.actions, value.spells, value.skills, value.spellcasting, value.classes].every(isListOrAbsent)
	);
}

const REFRESH_USAGE = 'usage: refresh <id> --digest <file> [--matches <file>]';

/** The value after `flag`, or undefined when there is none or the next token is another flag. */
function flagValue(rest: string[], flag: string): string | undefined {
	const index = rest.indexOf(flag);
	const value = index >= 0 ? rest[index + 1] : undefined;
	return value === undefined || value.length === 0 || value.startsWith('--') ? undefined : value;
}

function runRefresh(args: string[], deps: CliDeps): CliOutcome {
	const [id = '', ...rest] = args;
	const digestPath = flagValue(rest, '--digest');
	if (digestPath === undefined) {
		return fail(EXIT_CODES.referenceUnreadable, `${REFRESH_USAGE}; no --digest file was given`);
	}
	const matchesPath = flagValue(rest, '--matches');
	if (rest.includes('--matches') && matchesPath === undefined) {
		return fail(EXIT_CODES.referenceUnreadable, `${REFRESH_USAGE}; --matches was given with no file`);
	}

	if (id === MANIFEST_ID) {
		return fail(EXIT_CODES.savedUnreadable, `"${MANIFEST_ID}" is not a character id; it is reserved for the character manifest`);
	}
	if (!ID_GRAMMAR.test(id)) {
		return fail(EXIT_CODES.savedUnreadable, `the id "${id}" does not match the id grammar`);
	}

	const savedPath = targetPath(id);
	if (!deps.exists(savedPath)) {
		return fail(EXIT_CODES.characterMissing, `${savedPath} does not exist; refresh changes an existing sheet`);
	}

	const savedText = deps.readFile(savedPath);
	const saved = readSavedSheet(savedText);
	const { errors } = validateDraft(savedText, id);
	if (saved === undefined || errors.length > 0) {
		return fail(EXIT_CODES.savedUnreadable, [`${savedPath} is not a readable character file`, ...errors].join('\n'));
	}

	let digest: Digest;
	try {
		digest = readDigestFile(digestPath, deps);
		if (!isDigestShape(digest)) throw new Error('not a digest');
	} catch {
		return fail(EXIT_CODES.referenceUnreadable, `${digestPath} does not exist or is not a JSON digest file`);
	}

	let matches: RowMatches | undefined;
	if (matchesPath !== undefined) {
		let value: unknown;
		try {
			value = JSON.parse(deps.readFile(matchesPath));
		} catch {
			return fail(EXIT_CODES.referenceUnreadable, `${matchesPath} does not exist or is not JSON`);
		}
		// The row keys and fact keys the file may name come from this same saved file and digest.
		const rowFacts = buildRowFacts(digest);
		const fault = matchesFault(value, buildRows(saved, digest, rowFacts), rowFacts);
		if (fault !== undefined) return fail(EXIT_CODES.referenceUnreadable, `${matchesPath}: ${fault}`);
		matches = value as RowMatches;
	}

	return ok(JSON.stringify(buildRefreshReport(saved, digest, id, matches), null, 2));
}

export async function run(argv: string[], deps: CliDeps): Promise<CliOutcome> {
	const [command, ...args] = argv;

	switch (command) {
		case 'digest':
			return runDigest(args[0] ?? '', deps);
		case 'preview':
			return runPreview(args, deps);
		case 'write':
			return runWrite(args, deps);
		case 'refresh':
			return runRefresh(args, deps);
		default:
			return fail(EXIT_CODES.referenceUnreadable, `unknown command "${String(command)}"`);
	}
}

async function main(): Promise<void> {
	const fs = await import('node:fs');
	const deps: CliDeps = {
		readFile: (path) => fs.readFileSync(path, 'utf8'),
		exists: (path) => fs.existsSync(path),
		writeFile: (path, content) => fs.writeFileSync(path, content, { flag: 'wx' }),
		replaceFile: (path, content) => fs.writeFileSync(path, content),
		fetchFn: fetch
	};

	const result = await run(process.argv.slice(2), deps);
	if (result.stdout) console.log(result.stdout);
	if (result.stderr) console.error(result.stderr);
	process.exit(result.exitCode);
}

// Under vite-node, process.argv[1] is vite-node's own binary path, not this
// script, so a `argv[1] === import.meta.url` entry guard never fires. Skip
// only when Vitest imports this module for its tests; run otherwise.
if (!process.env.VITEST) {
	main();
}
