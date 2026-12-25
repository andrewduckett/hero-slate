## Story

#41 update-in-place — re-run on an existing character updates drifted values, keeps authored structure. https://github.com/andrewduckett/hero-slate/issues/41

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Where does a refresh from D&D Beyond start: an update path in `dndbeyond-to-slate`, a refresh step in `character-edit`, or a new skill? | `dndbeyond-to-slate` gets an update path: when the chosen id already has a character file, it offers a refresh instead of asking for a new id. It reuses `preview --edit --digest` and `write --edit`. `character-edit` and the exit-code-3 rule point to this path instead of to #41. | Assumption |
| D2 | Which values does a refresh update? | Only `level`, `hitPoints.max`, each ability value, each `combat` value and each pool `max`. Numbers inside section rows (to-hit, damage, save DC, skill bonus) move to a follow-up issue blocked by #41. The refresh tells the Author that section-row numbers are not refreshed. | Assumption |
| D3 | What happens to a pool that D&D Beyond has but the sheet does not, such as new spell slots at a new level? | The refresh offers each new pool for the Author to add, as new mode's pool offer does. It adds no section. It never removes a pool by itself: a saved pool that D&D Beyond no longer shows stays, and is listed as not checked. | Assumption |
| D4 | How does a saved entry find its D&D Beyond value when the Author renamed its label, such as Sunny's `1st Level` or Gimdak's `Spell Slots (1st)`? | The skill suggests a D&D Beyond fact for each saved entry, and the Author confirms the list. An entry with no match stays unchanged and is listed as not checked. The file format does not change; a stored source key can be a later story. | Assumption |
| D5 | What counts as an authoring conflict, when the file does not record which values the Author changed on purpose (such as Gimdak's Lay On Hands max of 35)? | Every difference from D&D Beyond is a suggested change. The Author can keep the saved value for any of them. The file format does not change. | Assumption |
| D6 | Is the edit preview's `Changes:` list enough to highlight changed values, or must the drawing of the sheet mark them too? | The `Changes:` list is enough: it names each old and new value. The drawing does not change. | Assumption |
| D7 | Is "Refresh" a glossary term, and what does it mean? | Yes: updating an existing character file's values from its D&D Beyond character, while keeping everything else the Author wrote: section structure, titles, colours, text and comments. Written to `openspec/glossary.md`. | Assumption |
| D8 | How is a refreshed value saved, and what happens to comments and untouched entries? | The refresh edits a draft at `.workspace/edit/<id>.yaml` in place, on the changed lines only, keeps every comment, and saves through the write tool's edit mode after the Author approves a preview. | Evidence: `openspec/specs/character-editing/spec.md`, `openspec/specs/dndbeyond-ingest/spec.md` (Edit mode, The edit preview warns when a comment is lost) |
| D9 | Does a refresh change a pool's id? | No. It changes only `max`, so each device keeps the pool's remaining uses. A changed id would reset them. | Evidence: `openspec/specs/dndbeyond-ingest/spec.md` (The edit preview warns when pool uses would reset) |
| D10 | Where do the new numbers come from? | From the digest, copied as they are. The skill computes no game rule. | Evidence: `openspec/specs/dndbeyond-ingest/spec.md` (Guided skill flow), `.agents/skills/dndbeyond-to-slate/SKILL.md` |
| D11 | What happens when a digest fact the refresh needs is `null`, such as an Armor Class from a source the tool does not recognize? | The saved value stays unchanged. The skill tells the Author the digest's reason and lists the entry as not checked. | Assumption |
| D12 | Does a refresh write outside character files? | No. A refresh is character work: it writes only `static/characters/` and `.workspace/`. | Evidence: `.agents/skills/character-work.md`, `openspec/glossary.md` (Character work) |
| D13 | After the value refresh, does the refresh offer other section changes, such as a changed trait, feature or spell? | Yes. After the value refresh, the refresh asks the Author whether they want any other section changes. If they do, it walks through them in the same way `dndbeyond-to-slate` walks through sections today. | User |

## Changes from the story

- **Cut: the stop-and-ask-for-a-new-id rule on an existing id.** The story replaces it with the refresh. The dndbeyond-ingest requirement "An existing id points to the edit skill" and the `character-edit` row for a refresh change to name the refresh path instead of #41.
- **Added: an offer of new pools.** The story's scope says a re-run of new mode adds new content, but new mode refuses an existing file. The refresh offers each new pool instead (D3). It still adds no section.
- **Added: a list of entries not checked.** Saved entries with no D&D Beyond match stay unchanged and are listed for the Author (D3, D4, D11).
- **Changed: "highlight changed values" means the `Changes:` list.** The drawing of the sheet does not mark values (D6).
- **Split: section-row numbers.** Refreshing the numbers inside section rows (to-hit, damage, save DC, skill bonus) moves to #155, `section-row-refresh`, blocked by #41 (D2).
- **Added: an offer of other section changes.** The story kept sections out of a refresh. The Author asked that, after the value refresh, the refresh asks whether they want other section changes, and walks through them as new mode does (D13). The automatic value refresh still changes no section.

Confirmed by user: yes
