## Why

A refresh from D&D Beyond (#41) updates level, hit points, abilities,
combat values and pool maximums, but it leaves the numbers in section rows
as they are. After each level-up, to-hit, damage, save DC and skill bonus
pills go stale, and the Author must find and change them by hand with
`character-edit`. #41 is merged, so the refresh path that this story
extends now exists.

## What Changes

- The `refresh` command's report gets a list of section rows. Each row
  shows its pills, the form of each pill, and a match that a name rule
  suggests (D2, D4).
- The report gets a list of row facts: each D&D Beyond action, spell,
  skill and `spellcasting` summary entry, with the numbers a pill can take
  (D2, D5, D7).
- The `refresh` command takes an optional `--matches <file>`: the row
  matches the Author confirmed. With it, the report gives each pill a
  status and, when the value differs, the new pill text. One row can match
  several skills (D3). A pill not in a step-12 form, or with no number to
  take, is kept and is not checked (D4, D5).
- The `dndbeyond-to-slate` refresh flow gets a row-refresh step after the
  new pools and before "Report what was not checked". The Author confirms
  each row's match, and accepts or declines each new pill value. The skill
  changes the draft with exact text edits of the accepted pills only (D6,
  D8).
- "Report what was not checked" lists each row pill that the refresh did
  not check, in place of the line that says section-row numbers are not
  refreshed (D6).
- The edit preview does not change. It still does not cross-check section
  pills (D6).
- The glossary's Refresh entry already says that a refresh can change the
  row pills the Author accepts (D9).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dndbeyond-ingest`: the refresh report adds rows and row facts, the
  `refresh` command takes `--matches`, the refresh flow adds the
  row-refresh step, and the refresh may change the row pills the Author
  accepts. The refresh exit codes and the "not checked" report change to
  match.

## Impact

- **Code:** `src/lib/ingest/ddb/refresh.ts` (the report), a new module for
  row pills and row facts under `src/lib/ingest/ddb/`, and
  `src/lib/ingest/ddb/cli.ts` (`--matches`). Tests beside each.
- **Skill:** `.agents/skills/dndbeyond-to-slate/SKILL.md`, the refresh
  steps R3 to R12.
- **Unchanged:** the app the players use, the character file format, the
  provider, the edit preview's cross-check, and the saved character files.
- **Dependencies:** none new.
