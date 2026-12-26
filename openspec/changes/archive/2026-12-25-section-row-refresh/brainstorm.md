## Story

#155 section-row-refresh — a refresh also offers updated numbers in section rows. https://github.com/andrewduckett/hero-slate/issues/155

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What is in and out of scope? | In: match each section row to a D&D Beyond item, with the Author confirming each match; suggest a new value for each pill in a matched row; the Author can keep the saved value for any suggestion; keep each row's text, title and order. Out: adding or removing rows or sections, and rewording row text. | Evidence: #155 packet (Scope) |
| D2 | What does a refresh match, a whole section row or each pill? | The whole row, to one item: an action, a spell, a skill or a `spellcasting` summary entry. Each pill then takes that item's number by its form. The summary entry is a fourth kind of item, so the "Cast a Spell" rows that step 7 writes (Gimdak, Sunny) are covered. | Assumption |
| D3 | Can one row match more than one skill, such as Gimdak's "talking people around (Persuasion, Intimidation), `[[+6]]` bonus"? | Yes, for skills only. A new value is suggested only when every matched skill has the same bonus. Otherwise the pill is kept and listed as not checked, with each skill's bonus, so the Author can split the row by hand with `character-edit`. | Assumption |
| D4 | Which pills can a refresh change? | Only a pill in a step-12 form: `[[+N]]` or `[[-N]]`, `[[d20+N]]` or `[[d20-N]]`, a dice string exactly as the digest gives it, and `[[DC N]]`. Every other pill, such as Sunny's `[[DC16 Con]]`, `[[2d8 + 5]]` and `[[+d4]]`, is kept and listed as not checked. | Assumption |
| D5 | Which digest number does each pill take, and what happens when there is none? | `[[d20±N]]` takes the to-hit (the spell attack for a summary entry); `[[DC N]]` takes the save DC; a dice pill takes the damage or healing; `[[±N]]` takes the skill bonus. The pill is kept and listed as not checked, with the digest's reason when there is one, when the item has no number of that kind, the number is unknown (such as Urven's Unarmed Strike damage), or the row has two pills of the same form. A changed pill keeps its form, and its number is copied from the digest. | Assumption |
| D6 | Where does the row refresh fit in the flow, and does the edit preview start checking section pills? | A new row-refresh step runs after the new pools and before "Report what was not checked". That report lists each row pill not checked, in place of the line that says section-row numbers are not refreshed. "Offer other section changes" runs after it, as now. The preview keeps "Section pills are not cross-checked": it cannot know which match the Author confirmed. | Assumption |
| D7 | Where do the new pill numbers come from? | From the digest, copied as they are. The refresh computes no game rule. | Evidence: `.agents/skills/dndbeyond-to-slate/SKILL.md` (step 12), `openspec/specs/dndbeyond-ingest/spec.md` |
| D8 | How is a changed pill saved? | By an exact text edit of the pill in the draft at `.workspace/edit/<id>.yaml`, then the edit preview and the write tool's edit mode after the Author approves. Comments and every other line stay as they are. | Evidence: `.agents/skills/dndbeyond-to-slate/SKILL.md` (R8, R11, R12), `openspec/specs/character-editing/spec.md` |
| D9 | The glossary's Refresh entry says a refresh keeps "section structure, titles, colours, text and comments". Does it change now that a refresh can change row pills? | Yes. The entry keeps "section structure, titles, colours, row text other than the pill numbers the Author accepts, and comments". The change is its own `docs:` commit. As written, the entry says the opposite of what a row refresh does, and readers check the glossary to see what a refresh may change. | Assumption |

## Changes from the story

- **Added: a `spellcasting` summary entry as a fourth kind of match.** The packet names only actions, spells and skills, but "Cast a Spell" rows take their numbers from the summary (D2).
- **Added: one row can match several skills.** A value is suggested only when their bonuses are equal (D3).
- **Cut: changes to irregular pills.** A pill not in a step-12 form is kept and listed as not checked, because changing it means rewording the Author's text (D4).
- **Added: a new Refresh definition in `openspec/glossary.md`.** A refresh now changes the pill numbers the Author accepts (D9).
- **Changed: the "not checked" report.** It lists each row pill that the refresh did not check, in place of the blanket line that points to #155 (D6).

Confirmed by user: yes
