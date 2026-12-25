## Why

A character levels up, and its sheet goes stale. Today `dndbeyond-to-slate`
refuses an id that already has a character file, and `character-edit`
makes the Author type every new number by hand. The Author needs a way to
bring a shipped sheet's values back in line with D&D Beyond without losing
the sections, titles, colours, text and comments they wrote.

## What Changes

- Adds a **refresh** path to the `dndbeyond-to-slate` skill (D1). When the
  confirmed id already has a character file, the skill offers a refresh
  instead of asking for a new id. A refresh:
  - updates only `level`, `hitPoints.max`, each ability value, each `combat`
    value and each pool `max` (D2)
  - suggests a D&D Beyond fact for each of those saved entries, including
    renamed ones, and the Author confirms the list (D4)
  - shows every difference as a suggested change, which the Author can
    decline (D5)
  - offers each pool that D&D Beyond has and the sheet lacks, and never
    removes a pool or changes a pool id (D3, D9)
  - lists every entry it did not check, and says that section-row numbers
    are not refreshed (D2, D3, D4, D11)
  - takes every number from the digest (D10), edits a draft in place,
    keeps every comment (D8), and saves through `write --edit` after the
    Author approves the `preview --edit` output (D6)
  - then asks whether the Author wants other section changes, and walks
    through them as new mode does (D13)
- Adds a read-only `refresh` command to the ingest tool,
  `src/lib/ingest/ddb/cli.ts`. It compares a saved character file with a
  digest and prints, as JSON, each refreshable entry with the fact it
  matches by the cross-check's label rules, and every digest fact the
  refresh can use. It writes nothing.
- Routes a refresh to the new path: the exit-code-3 step of
  `dndbeyond-to-slate` and the `character-edit` skill name the refresh path
  instead of issue #41.
- Out of scope: numbers inside section rows (#155); a stored D&D Beyond
  source key on each entry; marking changed values in the drawing of the
  sheet (D6); any change to the character file format.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dndbeyond-ingest`: adds the `refresh` tool command and the skill's
  refresh path, which values a refresh updates, how it matches, suggests,
  offers new pools and reports entries not checked, and the offer of
  other section changes. "An existing id points to the edit skill"
  becomes an offer of a refresh.
- `character-editing`: a request for a refresh from D&D Beyond points to
  the refresh path of `dndbeyond-to-slate` instead of issue #41.

## Impact

- **App code:** a new module `src/lib/ingest/ddb/refresh.ts` with its
  tests, the `refresh` command in `src/lib/ingest/ddb/cli.ts`, and the
  label rules moved out of `src/lib/ingest/ddb/crosscheck.ts` so both
  share them. The app the players use does not change.
- **Agent instructions:** `.agents/skills/dndbeyond-to-slate/SKILL.md`
  (the refresh path and step 13) and `.agents/skills/character-edit/SKILL.md`
  (the refresh row). `.claude/skills` is a symlink to `.agents/skills`.
- **Specs:** deltas to `dndbeyond-ingest` and `character-editing`. The
  glossary already defines Refresh (commit `a79702d`).
- **Character files, dependencies, CI, deploy:** no change.
