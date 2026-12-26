## Context

- **The refresh command exists (#41).** `runRefresh` in
  `src/lib/ingest/ddb/cli.ts` checks its input in a fixed order and prints
  `buildRefreshReport(saved, digest, id)` from
  `src/lib/ingest/ddb/refresh.ts`: `entries`, `facts` and `newPools`. It
  never writes. `run(argv, deps)` takes injected `CliDeps`, so tests drive
  it with no real file system.
- **The digest already holds every row number.** `actions` (`toHit`,
  `damage`, `saveDc`, each with a reason), `spells` (one `ways` list per
  spell, each way with `toHit`, `damage`, `healing`, `saveDc`), `skills`
  (`bonus`) and `spellcasting` (`spellAttack`, `saveDc`). A number that is
  `null` with a reason is unknown. A number that is `null` with no reason
  does not apply, such as the save DC of a weapon attack.
- **Rows and pills have app rules.** `resolveSections` in
  `src/lib/character/sections.ts` gives the sections and rows the app
  renders. `parse` in `src/lib/richtext/parse.ts` finds a pill as `[[`, up
  to the next `]]`, with text that is not empty after trimming. It returns
  the trimmed text only, not the span as written.
- **Real rows.** Gimdak titles rows after their D&D Beyond names with an
  emoji in front (`🔨 Warhammer`, `🗣️ Command`). Sunny and Gimdak rename
  skill rows (`👀 Spotting Things`, `👑 Royal Voice`). Both have a
  `Cast a Spell` row. Sunny has irregular pills (`[[DC16 Con]]`,
  `[[2d8 + 5]]`, `[[+d4]]`).
- **Record 0009** puts numbers in tested tools and choices with the agent
  and the Author. #41's design (D-1) applied it to the refresh: the tool
  reports, the agent confirms and edits the draft.
- **The skill.** `.agents/skills/dndbeyond-to-slate/SKILL.md` runs the
  refresh in steps R1 to R12. Step R10 is the only step that writes row
  pills today, by the pill rules of step 12.
- **`openspec validate --strict` warns on `issue_kind`**, as in #41. The
  specs themselves have no errors.

## Goals / Non-Goals

**Goals:**

- Every new pill value comes from tested code, as every refreshed entry
  value does. The agent never looks a row number up in the digest JSON.
- The rules the brainstorm settled (D3, D4, D5) live in code with tests,
  not in skill prose.
- Reuse the `refresh` command, the draft at `.workspace/edit/<id>.yaml`,
  `preview --edit` and `write --edit`. Add no second save path.

**Non-Goals:**

- A tool that edits the draft. The agent makes exact text edits, as in
  #41.
- Cross-checking section pills in the preview (brainstorm D6).
- Splitting, adding, removing or rewording rows.
- Changing a pill that is not in a step-12 form (brainstorm D4).
- Any change to the character file format.

## Test Seams

- **Primary test seam:** `buildRefreshReport(saved, digest, id, matches)`
  in `src/lib/ingest/ddb/refresh.test.ts`, the seam #41 made. It covers
  the row facts, the rows, the pill forms, the name rule and each pill
  status.
- **Existing seams reused:**
  - `run(argv, deps)` in `src/lib/ingest/ddb/cli.test.ts`, with the
    `filesDeps` helper, for `--matches`: exit code 4 for each matches-file
    fault, the empty standard output, no write, and the report on success.
  - A scripted manual walkthrough for the skill's scenarios, as in #41.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the authoring tool under `src/lib/ingest/ddb/` (one
  new module, the report and the `refresh` command extended) and one skill
  file. The app the players use, the provider, the character file format,
  the edit preview and the saved character files do not change.

## Decisions

### D-1. The report pairs pills with numbers; the Author's matches go back in a file

The report lists each row and each digest item that a row can match. The
agent shows the rows to the Author with the report's suggested matches,
and the Author confirms or changes each one. The agent writes the
confirmed matches to `.workspace/edit/<id>.matches.json` and runs
`refresh` again with `--matches`. The second report gives each pill its
status and, when it differs, the new pill text. The agent copies that
text into the draft.

Alternatives:

- **The report lists rows and item numbers; the agent pairs them.** This
  is what #41 did for a match the Author changes (step R6). But a row has
  more rules than an entry: the pill form, two pills of one form, damage
  or healing, several skills with equal bonuses, the sign of a new pill.
  In skill prose they would have no tests, and each run could apply them
  differently. Record 0009 rejects that for numbers.
- **A second command, such as `refresh-rows`.** It would repeat the id,
  saved-file and digest checks of `refresh`. One command with one more
  optional flag keeps one check order and one report.
- **The tool writes the draft.** Rejected for the reasons of #41's D-1.

The second run costs one more command. It keeps the numbers in tested code
and every choice with the Author. This applies record 0009 as it stands,
so it needs no new record.

### D-2. One new module holds the row rules

`src/lib/ingest/ddb/rows.ts` exports `buildRowFacts(digest)` and
`buildRows(saved, digest, rowFacts, matches)`. `buildRefreshReport` gains
an optional fourth parameter, `matches`, and adds `rowFacts` and `rows`
to the report. `refresh.ts` stays about entries. The module imports
`resolveSections` so the rows are the ones the app renders, and
`normalizeLabel` from `labels.ts` for the name rule.

### D-3. The report shape

```json
{
  "rowFacts": [
    { "fact": "action:Warhammer", "kind": "action", "name": "Warhammer", "toHit": 9, "damage": "1d8+6" },
    { "fact": "action:Unarmed Strike", "kind": "action", "name": "Unarmed Strike", "toHit": 8,
      "damage": null, "reasons": { "damage": "..." } },
    { "fact": "skill:Persuasion", "kind": "skill", "name": "Persuasion", "bonus": 6 },
    { "fact": "spellcasting:Paladin", "kind": "spellcasting", "name": "Paladin", "toHit": 7, "saveDc": 15 }
  ],
  "rows": [
    { "key": "1.1", "section": "Action", "title": "🔨 Warhammer",
      "body": "Smash! [[d20+8]] to hit, [[1d8+5]] damage — and you can push them back 10 feet",
      "suggested": ["action:Warhammer"], "match": ["action:Warhammer"],
      "pills": [
        { "text": "[[d20+8]]", "form": "toHit", "status": "differs", "dndBeyond": 9, "suggested": "[[d20+9]]" },
        { "text": "[[1d8+5]]", "form": "dice", "status": "differs", "dndBeyond": "1d8+6", "suggested": "[[1d8+6]]" }
      ] }
  ]
}
```

- **Not-checked pills.** A pill with the status `not-checked` has `why`,
  and no `dndBeyond` or `suggested`. An `unknown` pill adds `reason`, a
  string. A `skills-differ` pill adds `bonuses`, a list of
  `{ "name", "bonus" }` objects in the order of the row's `match` list,
  such as
  `{ "text": "[[+6]]", "form": "bonus", "status": "not-checked", "why": "skills-differ", "bonuses": [{ "name": "Persuasion", "bonus": 6 }, { "name": "Intimidation", "bonus": 7 }] }`.
  A list keeps the matched order, which a map would not show.
- **Number fields.** For each number the item kind can have, the field is
  present when the digest gives a value, or `null` with a reason. A
  number that is `null` with no reason gives no field. So "the item has
  no number of that kind" is a missing field, and "unknown" is `null`.
- **Spell way.** `pickWay(spell)` takes the way with the earliest status
  in `cantrip`, `always`, `granted`, `prepared`, `not-prepared`, first in
  digest order on a tie: the rule step 8 of the skill uses to write a
  Magic row. A spell with no ways gives an item with no number fields.
- **Cast a Spell.** The class level comes from the digest's `classes`
  list, by the `spellcasting` entry's class name. A class name with no
  `classes` item counts as level 0.
- **Duplicate names.** Within one kind, the first item with a name wins,
  as `uniqueLimitedUses` does for pools.
- **Row keys.** `<section>.<row>`, counted from 1 over the resolved
  sections and rows. They are stable between the two runs because the
  saved file does not change between them.
- **`match` without `--matches`.** It is `suggested`, so the first report
  already has pill statuses. The skill does not show them before the
  Author confirms the matches; it shows the second report's statuses.

### D-4. Finding and classifying pills

`findPills(body)` scans as `parse` does: at `[[`, find the next `]]`; a
span with text that is empty after trimming is not a pill, and the scan
goes on after it, as `parse` does. It returns each span as written, so the
agent can replace that exact text. A test checks that `findPills` and
`parse` find the same pills in each saved character file.

The form uses anchored expressions on the trimmed text: `^[+-]\d+$`,
`^d20[+-]\d+$`, `^\d+d\d+(?:[+-]\d+)?$` and `^DC \d+$`. Anything else is
`other`. `[[1d20+5]]` is a `dice` pill under these rules, not a to-hit;
step 12 never writes that form, so the edge has no effect on files the
skill drafted.

### D-5. Pill status order and values

`pillStatus` checks the cases in the order the spec lists: `irregular`,
`no-match`, `same-form`, `no-number`, `two-numbers`, `unknown`,
`skills-differ`. Then it compares. For several skills, `unknown` comes
before `skills-differ`: a bonus that cannot be read makes the equality
check meaningless.

The comparison reads the saved number from the pill's text with the same
expression that found its form, so `[[d20+8]]` reads as 8. A dice pill
compares the trimmed text with the digest string. `formatPill(form, value)`
writes the new pill: `+` for zero and positive numbers, `-` for negative
ones, and the dice string as the digest gives it.

### D-6. Reading the matches file

`runRefresh` reads `--matches` after the digest, as check 6. The file must
be a JSON object; each key must be a row key in this report; each value
must be a list of strings that are `rowFacts` keys; a list of more than
one must hold only `skill:` keys. The first fault exits 4 with
`<file>: <fault>`, naming the key, such as
`.workspace/edit/gimdak.matches.json: row 1.1 matches action:Warhammer and skill:Athletics; only skills can share a row`.
The check needs the row keys and fact keys, so the CLI builds the row
facts and rows first, then validates the file, then builds the report.

`isDigestShape` (check 5) also requires `actions`, `spells`, `skills`,
`spellcasting` and `classes` to be lists or absent, and `rows.ts` reads an
absent list as empty. A digest file with, for example, `actions: {}` then
exits 4 and names the digest file, as one with a broken `limitedUses` does
now. Without this check, `buildRowFacts` throws an unhandled `TypeError`.

The exit-code table in "Failures are distinct and actionable" and the
table comment in `src/lib/ingest/ddb/exitCodes.ts` add the matches-file
faults to code 4 for refresh.

### D-7. The skill's new step and its numbering

The refresh steps become R1 to R13. The new step R8, "Refresh the section
rows", runs after R7 (new pools). It:

1. lists each row with a pill whose form is not `other`, with the
   report's `suggested` match, and suggests a match for each row without
   one;
2. writes the confirmed matches to `.workspace/edit/<id>.matches.json`,
   and runs `refresh` again with `--matches`;
3. suggests each `differs` pill as `old → new`, and the Author accepts or
   keeps each one.

R9 (change the draft) adds the accepted pill edits: in the row's body
line, replace the pill's `text` with its `suggested` text. The report
never marks a pill `differs` when another pill of its form is in the same
row, so each changed pill's text occurs once in its body. When two rows
have the same body line, the agent includes the row's title line in the
edit so it changes the right one, as `character-edit` step 3 does.

R10 (report what was not checked) lists each `not-checked` pill and drops
the line that points to #155. R12 (preview) expects the change list to
name the rows with accepted pills too. R11 (other section changes) keeps
its text; its rows still take numbers from the digest JSON by step 12.
The skill's intro sentence that says only R10's rows read the digest JSON
changes to name R11.

Four other skill passages change too:

- The intro sentence "It changes a section only in step R10" becomes: a
  refresh changes the accepted row pills in R8 and R9, and changes other
  section text only in R11, and only in a section the Author names. A plain
  link fix to R11 would contradict R8.
- The intro rule "never look a number up in the digest JSON" also covers
  row pills: a new pill text comes only from a `differs` pill's
  `suggested` in the second report. The first report's `match` and pill
  statuses are not shown to the Author.
- R8 says what to do when the second `refresh` run exits 4 because of the
  matches file: read the message, correct
  `.workspace/edit/<id>.matches.json` and run it again. It does not run
  the digest tool again. R3's exit-code table keeps its row for the
  first run.
- R8 starts with a skip rule: when no row has a pill whose form is not
  `other`, skip the step, write no matches file and run no second report.

## Risks / Trade-offs

- [The agent edits a pill in the wrong row when two rows share a body]
  → D-7 says to include the title line in the edit, and the edit
  preview's change list names each changed row, so the Author sees a wrong
  row before approval.
- [Row keys differ between the two runs, so a match lands on the wrong
  row] → Both runs read the saved file, which a refresh does not change
  before the write. The skill runs the second report before it edits the
  draft, and the keys come from the same resolver both times.
- [The name rule suggests a wrong match, such as a row named after an
  action that is not the one it describes] → Every match needs the
  Author's confirmation, as #41's label rules do.
- [A digest dice string outside the dice grammar, such as `1d8+1d6`]
  → The saved pill is then `other`, or the comparison says `differs`, and
  the suggestion copies the digest string as it is. Step 12 writes that
  same string for a new sheet, so the two paths agree.
- [The report grows by one item per digest action, spell and skill]
  → Tens of items for a level-10 character. The agent reads the rows, and
  looks items up by key; the full list is for the matches it suggests.

## Migration & Rollback

N/A. No file format or saved data changes. Rolling back removes the
`--matches` flag and the two new report fields; the skill text goes back
with the same commit range.
