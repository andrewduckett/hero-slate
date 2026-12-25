## Context

- **The ingest tool.** `src/lib/ingest/ddb/cli.ts` holds `digest`,
  `preview` and `write`. `run(argv, deps)` is pure: it takes an injected
  `CliDeps` (`readFile`, `exists`, `writeFile`, `replaceFile`, `fetchFn`)
  and returns `{ exitCode, stdout, stderr }`. Only `main` touches the real
  file system. An unknown command exits with code 4 today.
- **Edit mode already exists.** `preview --edit` reads the saved file,
  validates and draws the draft, and prints a `Changes:` list (old → new for
  each value) and warnings for reset pool ids and lost comments. It also
  takes `--digest`, so the cross-check runs in edit mode. `write --edit`
  replaces the saved file byte for byte. Record 0013 makes this the only
  way to save an edit.
- **The label rules live in `crosscheck.ts`.** `ABILITY_ALIASES`,
  `COMBAT_ALIASES`, `slotLabelLevel`, `PACT_LABEL` and `toNumber` match a
  draft entry to a digest fact. They are private to `crosscheckDraft`,
  which reads entries through `validEntries` and `resolvePools(pools, null)`
  so it sees only what the app renders.
- **Real labels miss those rules.** Sunny's slot pools are `1st Level` to
  `4th Level`; Gimdak's are `Spell Slots (1st)` and `Spell Slots (2nd)`.
  The cross-check skips both today. Gimdak's `Lay On Hands` has `max: 35`,
  set by hand.
- **Record 0009** splits the work: tested tools compute the facts, the agent
  writes the sheet, and the agent never writes a character file itself.
- **The skills.** `.agents/skills/dndbeyond-to-slate/SKILL.md` runs new mode
  in 14 steps; step 13 sends exit code 3 to `character-edit` and #41.
  `.agents/skills/character-edit/SKILL.md` edits a draft at
  `.workspace/edit/<id>.yaml` with exact text edits, and its "changes that
  belong elsewhere" table points a refresh to #41. `.claude/skills` is a
  symlink to `.agents/skills`.
- **`openspec validate --strict` warns on `issue_kind`.** lets-spec writes
  `issue_kind` to `.openspec.yaml`, and OpenSpec does not know the key, so
  strict validation of this change fails on that one warning. The specs
  themselves pass.
- **This worktree has no `node_modules`.** Run `npm ci` before the first
  test.

## Goals / Non-Goals

**Goals:**

- Give the agent a tested, read-only report that pairs each refreshable
  entry with its D&D Beyond fact, so no number in a refresh is computed or
  looked up by the agent.
- Use one set of label rules for the cross-check and the refresh report.
- Reuse edit mode for the draft, the preview and the save. Add no second
  save path.
- Keep the agent's judgement where record 0009 puts it: matching renamed
  labels, wording, and the Author's choices.

**Non-Goals:**

- A tool that writes the refreshed draft. The agent edits the draft in
  place, as `character-edit` does.
- Refreshing section-row numbers (#155).
- Storing a D&D Beyond source key on an entry, or any other change to the
  character file format.
- Marking changed values in the drawing of the sheet (brainstorm D6).
- Adding a missing `level` or `hitPoints` field. An absent field gives no
  report item, and the refresh adds no field.

## Test Seams

- **Primary test seam:** `run(argv, deps)` in
  `src/lib/ingest/ddb/cli.test.ts`, with the existing `filesDeps` helper
  answering per path for the saved file and the digest file. It drives the
  `refresh` command end to end: exit codes 0, 4, 6 and 7, the empty
  standard output on failure, no call to `writeFile` or `replaceFile`, and
  the JSON on standard output.
- **Existing seams reused:**
  - a module test beside the new report module,
    `src/lib/ingest/ddb/refresh.test.ts`, in the pattern of
    `crosscheck.test.ts`, for the entry, status, fact and new-pool rules,
    which would be verbose through `run`
  - `src/lib/ingest/ddb/crosscheck.test.ts`, unchanged, which guards the
    move of the label rules
  - a scripted manual walkthrough for the skill's scenarios, the seam the
    other character skills use (archived change
    `2026-11-26-edit-character-sheet`, section 4)

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the authoring tool under `src/lib/ingest/ddb/` (one new
  module, one new command, the label rules moved to a shared module) and
  two skill files. The app the players use, the provider, the character
  file format and the saved character files do not change.

## Decisions

### D-1. A read-only `refresh` command reports; the agent edits the draft

The tool compares the saved file with the digest and prints a report. The
agent reads the report, confirms matches and changes with the Author, and
edits `.workspace/edit/<id>.yaml` in place. `preview --edit --digest` and
`write --edit` do the rest.

Alternatives:

- **Skill only: the agent reads the digest JSON.** No code, but the label
  rules would live twice, once in code and once in prose, and the agent
  would look up every number by hand in a large JSON object. Record 0009
  rejected this for numbers.
- **The tool writes the refreshed draft.** It would need flags for each
  confirmed match and each declined change, and a YAML writer that keeps
  comments. That is the "tool writes the sheet" path that record 0009
  rejected, and it adds a second way to change a character file.

The report keeps the numbers in tested code and the choices with the agent
and the Author. It fits record 0009 as it stands, so no new record is
needed for it.

### D-2. One module holds the label rules

Move `ABILITY_ALIASES`, `COMBAT_ALIASES`, the slot-label and pact-label
rules and `toNumber` from `crosscheck.ts` to a new
`src/lib/ingest/ddb/labels.ts`. It exports three matchers that take a label
and return a fact key or `undefined`: `abilityFact(label)` gives
`ability:<key>`, `combatFact(label)` gives `armorClass`, `speed` or
`initiative`, and `poolFact(label, digest)` gives `limitedUse:<name>`,
`slots:<N>` or `pactMagic`, in the cross-check's order. `crosscheck.ts`
calls the matchers and keeps its own output. Its tests do not change, and
they must still pass.

`poolFact` matches a limited use by the digest's own name, so the key
holds the digest's spelling, such as `limitedUse:Wild Shape`, whatever case
the saved label uses. When two limited uses have the same name, it matches
the first, as the cross-check does today. A slot label gives `slots:<N>`
and a pact label gives `pactMagic` whatever the digest holds; the report
sets the status. The matchers keep the cross-check's guards for a digest
with no `limitedUses`, `spellSlots` or `pactMagic` field (`?? []`,
`?? null`).

### D-3. The report shape

`buildRefreshReport(saved, digest)` in `src/lib/ingest/ddb/refresh.ts`
returns a JSON-clean object:

```json
{
  "id": "sunny",
  "entries": [
    { "block": "level", "saved": 7, "fact": "level", "dndBeyond": 8, "status": "differs" },
    { "block": "pools", "id": "spell-slots-1", "label": "1st Level", "saved": 4,
      "fact": null, "dndBeyond": null, "status": "no-match" }
  ],
  "facts": [
    { "fact": "level", "name": "Level", "value": 8 },
    { "fact": "armorClass", "name": "Armor Class", "value": null, "reason": "..." },
    { "fact": "limitedUse:Wild Shape", "name": "Wild Shape", "value": 2, "reset": "short rest" },
    { "fact": "slots:1", "name": "Level 1 spell slots", "value": 4 }
  ],
  "newPools": ["limitedUse:Wild Shape", "slots:1"]
}
```

- Ability, combat and pool entries come from `validEntries` and
  `resolvePools(pools, null)`, as in the cross-check, so an entry the app
  would not render gives no item. `saved` is the raw value from the file,
  before `toNumber`, and `null` when the entry has no `value`, so the JSON
  never drops the field.
- `toNumber` reads every block's saved value, as in the cross-check. A
  saved value that `toNumber` cannot read, such as a speed of `"30 ft."`,
  is `differs`: the Author sees the suggestion and can keep the text.
- The `level` item and the `hitPoints.max` item appear when the saved file
  has that field, whatever its value: the field's presence decides, not
  `resolveHitPoints`. A `hitPoints.max` of `0` is `differs`, so the refresh
  can repair it.
- A slot-label pool against a `null` `spellSlots` is `unknown`, with
  `fact` `slots:<N>` and the digest's reason. A pact-label pool against no
  Pact Magic and no reason is `not-shown`, with `fact` `pactMagic`.
- `facts` holds one item for each key. Two limited uses with one name give
  one item, for the first.
- `facts` lists, in order: `level`, `hitPointsMax`, the six abilities in
  `ABILITY_ORDER`, `armorClass`, `speed`, `initiative`, each limited use in
  digest order, each slot level, then `pactMagic`. The `reset` field copies
  the digest's reset word.
- `newPools` uses the same matchers as `entries`, so a fact that a renamed
  pool shows (Sunny's `1st Level`) is still listed. The skill drops it when
  the Author confirms the match.

JSON, not text, because the agent is the reader, as for `digest`. The
Author sees the skill's match list and, later, the preview's `Changes:`
list.

### D-4. Exit codes and checks for `refresh`

`runRefresh` checks in this order, so a failure never prints a partial
report:

1. No `--digest <file>`, or `--digest` with no value after it: exit 4 with
   a usage message, as an unknown command does today.
2. The id is `manifest` or outside the character id grammar: exit 7,
   before any `exists` or `readFile` call. `refresh` takes a raw id, not a
   draft path, so it must not probe a path such as
   `static/characters/../x.yaml`.
3. `static/characters/<id>.yaml` is missing: exit 6, the edit-mode code.
4. `validateDraft(savedText, id)` reports an error, or the YAML does not
   parse to a mapping: exit 7, with
   `static/characters/<id>.yaml is not a readable character file`, then
   each error.
5. The digest file is missing or is not JSON: exit 4, with a message that
   names the file. `refresh` catches the error that `readDigestFile`
   throws; `preview` keeps its behavior.
6. Build the report and print it with exit 0.

A new code, 7, keeps the codes distinct: code 1 means "the draft has
errors", and a refresh has no draft yet. Add `savedUnreadable: 7` to
`EXIT_CODES` and a row to its table comment, and add `refresh` to the
rows for codes 4 and 6. The spec delta modifies "Failures are distinct and
actionable" to match.

### D-5. The skill's refresh path

`dndbeyond-to-slate/SKILL.md` gets a new top-level section, "Refresh an
existing character", with one heading per step of "Refresh flow". It
refers back to the new-mode steps instead of copying them: step 3 of new
mode for digest failures, step 6 for the pool offer (labels, colors, ids,
the 100-use gap), and steps 7 to 10 and the pill rules of step 12 for the
section walk.

- **Entry points.** Step 5 of new mode checks whether
  `static/characters/<id>.yaml` exists once the Author confirms the id, and
  offers a refresh or a different id. Step 13's exit-code-3 paragraph makes
  the same offer. A refresh chosen at either point reuses the digest file
  new mode already wrote, starts at the refresh command, and drafts from the
  saved file; it leaves the new-character draft alone.
- **Order.** The refresh command runs before the copy to
  `.workspace/edit/<id>.yaml`. On exit 6 or 7 the skill relays the message,
  creates no draft and stops; for 7 it points the Author to
  `character-edit`, whose preview can repair a broken saved file. The skill's description line and its opening paragraph
  name the refresh, so a request such as "update Sunny from D&D Beyond"
  selects this skill.
- **The reference.** When the Author starts from an id, the skill reads the
  saved file's `links` and offers a URL on `dndbeyond.com/characters/` as
  the reference.
- **The match list.** One line per report item: block, label, saved value,
  fact and D&D Beyond value. For each `no-match` item the agent suggests a
  fact key from `facts`, or none. The Author confirms the whole list before
  any change is suggested.
- **The suggestions.** One line per confirmed match that differs, old →
  new. The Author can keep any saved value. A signed-string saved value
  takes the new value as a signed string.
- **The draft edit.** Exact text edits on the value lines only, as in
  `character-edit` step 3. New pools go after the last saved pool, in the
  saved file's indentation.
- **The section walk (brainstorm D13).** The Author names the sections to
  change. For each, the agent follows the matching new-mode step (Your Turn,
  Magic or Strengths), starting from the saved rows: it recommends rows
  from the digest, and the Author keeps, cuts, swaps or adds rows. A
  section of another kind gets the same keep, cut, swap or add choices,
  with rows from the digest the Author asks for. When the Author asks for a
  Your Turn, Magic or Strengths section the sheet lacks, the walk drafts it
  as new mode would. This reads D13's "in the same way the skill does
  today" as new mode's section steps, because the refresh lives in
  `dndbeyond-to-slate`.

### D-6. Routing

- `character-edit/SKILL.md`: the refresh row of the "belongs elsewhere"
  table points to the refresh path of `dndbeyond-to-slate`.
- `AGENTS.md` (the "Character work" section, outside the lets-spec
  markers) and `.agents/skills/character-work.md`: the routing sentence
  adds that a refresh from D&D Beyond uses `dndbeyond-to-slate`.
- The `character-editing` main spec changes through its delta; no other
  skill names #41.

## Risks / Trade-offs

- [The agent copies a wrong number from the report] → The report holds the
  exact value next to its key. `preview --edit --digest` cross-checks every
  rule-matched entry, and the `Changes:` list shows each old and new value
  for the Author to approve.
- [The agent suggests a wrong match for a renamed label] → Nothing is used
  until the Author confirms the match list, and an entry with no confirmed
  match stays unchanged and is reported as not checked.
- [The label rules drift between the cross-check and the refresh] → One
  module holds them (D-2), and both test files cover them.
- [A new pool appears twice, as a renamed saved pool and as a new pool] →
  The skill drops a `newPools` key once the Author matches it to a saved
  pool, and the walkthrough checks this with Sunny's `1st Level`.
- [The section walk grows the story] → It reuses new mode's steps by
  reference, and changes only the sections the Author names. The
  walkthrough covers one "no" and one added row.
- [Strict validation fails on `issue_kind`] → The tasks validate the change
  without `--strict`, and check that the only strict finding is the
  `issue_kind` warning.

## Migration & Rollback

N/A. No data or file format changes shape. Rollback is a revert of the
branch; saved character files are untouched by the tool, and a refresh the
Author already saved is an ordinary edit.
