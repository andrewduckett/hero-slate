## MODIFIED Requirements

### Requirement: The refresh command reports without writing

The ingest tool SHALL have a `refresh` command: `refresh <id> --digest <file> [--matches <file>]`. It SHALL compare the *saved file*, `static/characters/<id>.yaml`, with the digest file, and print the result to standard output as one JSON object, the *refresh report*. The optional `--matches` file holds the row matches the Author confirmed ("Row matches file"). The command SHALL NOT create, change or delete any file.

#### Scenario: A report for a saved sheet

- **WHEN** the Author runs `refresh sunny --digest .workspace/sunny.digest.json`, and `static/characters/sunny.yaml` exists
- **THEN** the command prints one JSON object and exits with code 0
- **AND** every file under `static/characters/` is unchanged

#### Scenario: A report with row matches

- **WHEN** the Author runs `refresh gimdak --digest .workspace/gimdak.digest.json --matches .workspace/edit/gimdak.matches.json`, and both files are valid
- **THEN** the command prints one JSON object and exits with code 0
- **AND** every file under `static/characters/` and `.workspace/` is unchanged

### Requirement: Refresh exit codes

The refresh command SHALL check its input in this order, and stop at the first failure:
1. It SHALL exit with code 4 when no `--digest <file>` is given, or when `--matches` is given with no file after it.
2. It SHALL exit with code 7 when the id is `manifest` or is outside the character id grammar. It SHALL do this before it reads or checks any file.
3. It SHALL exit with code 6 when the saved file does not exist.
4. It SHALL exit with code 7 when the saved file is not a readable character file: the draft validation reports an error for it.
5. It SHALL exit with code 4 when the digest file does not exist or cannot be read as JSON.
6. It SHALL exit with code 4 when a `--matches` file is given and it does not exist, cannot be read as JSON, or breaks a rule of "Row matches file".

On every failure, its message SHALL name the file or the argument at fault, and it SHALL print nothing to standard output. "Failures are distinct and actionable" lists codes 4, 6 and 7 for refresh, and no other tool SHALL use code 7.

#### Scenario: A report for a missing character

- **WHEN** the Author runs `refresh nobody --digest .workspace/x.digest.json`, and `static/characters/nobody.yaml` does not exist
- **THEN** the command exits with code 6
- **AND** its message names `static/characters/nobody.yaml`

#### Scenario: A report for a broken saved file

- **WHEN** `static/characters/sunny.yaml` holds `level: 6` and no `name`
- **THEN** `refresh sunny --digest <file>` exits with code 7
- **AND** its message names `static/characters/sunny.yaml`

#### Scenario: The manifest is not a character

- **WHEN** the Author runs `refresh manifest --digest <file>`
- **THEN** the command exits with code 7
- **AND** it reads no file

#### Scenario: An id outside the grammar reads no file

- **WHEN** the Author runs `refresh ../secrets --digest <file>`
- **THEN** the command exits with code 7
- **AND** it reads and checks no file

#### Scenario: No digest file is given

- **WHEN** the Author runs `refresh sunny` with no `--digest`
- **THEN** the command exits with code 4
- **AND** it prints nothing to standard output

#### Scenario: The digest file cannot be read

- **WHEN** `static/characters/sunny.yaml` is readable and the file given to `--digest` does not exist or is not JSON
- **THEN** `refresh sunny --digest <file>` exits with code 4
- **AND** its message names the digest file

#### Scenario: The matches flag has no file

- **WHEN** the Author runs `refresh sunny --digest <file> --matches` with nothing after `--matches`
- **THEN** the command exits with code 4
- **AND** it prints nothing to standard output

#### Scenario: The matches file cannot be read

- **WHEN** the saved file and the digest file are readable, and the file given to `--matches` does not exist or is not JSON
- **THEN** the command exits with code 4
- **AND** its message names the matches file

### Requirement: Failures are distinct and actionable

The digest, preview, write, and refresh tools SHALL end every failed run with a distinct non-zero exit code and at least one line of explanation on standard error. The digest and refresh tools SHALL write nothing to standard output on failure. The exit codes SHALL be:

| Code | Meaning | Tools |
|------|---------|-------|
| 0 | Success | all |
| 1 | The draft has at least one error | preview, write |
| 2 | The character is private, or the service refused access | digest |
| 3 | The target character file already exists (new-character mode) | preview, write |
| 4 | The character reference is unreadable, or the character does not exist; for refresh, no `--digest` file is given, the digest file cannot be read as JSON, `--matches` is given with no file, or the matches file cannot be read as JSON or breaks a rule of "Row matches file" | digest, refresh |
| 5 | A network failure, or a response the digest tool cannot read | digest |
| 6 | The target character file does not exist (edit mode), or the saved file does not exist (refresh) | preview, write, refresh |
| 7 | The saved character file is not a readable character file | refresh |

The digest tool SHALL fetch the character from the D&D Beyond character service. A private character's message SHALL tell the Author to set the character to Public on D&D Beyond and retry. "Required digest fields" and "Optional digest fields" say which responses are unreadable.

#### Scenario: A private character

- **WHEN** the service answers with HTTP 403
- **THEN** the tool exits with code 2
- **AND** its message tells the Author to set the character to Public and retry

#### Scenario: A missing character

- **WHEN** the service answers with HTTP 404
- **THEN** the tool exits with code 4

#### Scenario: A network failure

- **WHEN** the request fails before any response arrives
- **THEN** the tool exits with code 5

#### Scenario: An unexpected response shape

- **WHEN** the service answers with HTTP 200 but the body lacks the character data the digest needs
- **THEN** the tool exits with code 5
- **AND** its message names the missing part

#### Scenario: A field with the wrong type

- **WHEN** the service answers with HTTP 200 and `inventory` is an object instead of a list
- **THEN** the tool exits with code 5
- **AND** its message names `inventory`

#### Scenario: A null optional field means none

- **WHEN** the service answers with HTTP 200 and `bonusHitPoints` is `null`
- **THEN** the digest adds no bonus hit points
- **AND** the tool exits with code 0

### Requirement: Refreshable entries

The *refreshable entries* of a character file are `level`, `hitPoints.max`, each ability, each `combat` entry and each pool's `max`. The value refresh SHALL change no other value in a character file. It MAY add the new pools the Author keeps ("A refresh offers new pools and removes none"). The row refresh MAY change the pills of a section row, and only the pills the Author accepts ("A refresh changes only the accepted values"). Only "A refresh offers other section changes" MAY change a section in any other way, and only a section the Author names. The refresh report SHALL have an `entries` list in this order: `level` and `hitPoints.max` when the saved file has that field, then one item for each ability, combat entry and pool that the app would render, each in the saved file's order.

#### Scenario: Entries follow the saved order

- **WHEN** Sunny's saved file lists abilities Strength to Charisma, combat entries Armor Class, Speed and Initiative, and five pools
- **THEN** `entries` holds `level`, `hitPoints.max`, the six abilities, the three combat entries and the five pools, in that order

#### Scenario: An entry the app would not render is left out

- **WHEN** the saved file has two pools with the id `wild-shape`
- **THEN** `entries` holds one item for the pool id `wild-shape`

### Requirement: Refresh flow

The skill SHALL refresh in this order:
1. Get the D&D Beyond reference.
2. Run the digest tool.
3. Run the refresh command.
4. Copy the saved file to `.workspace/edit/<id>.yaml`.
5. Confirm the matches.
6. Suggest the differences.
7. Offer new pools.
8. Refresh the section rows.
9. Change the draft.
10. Report what was not checked.
11. Offer other section changes.
12. Preview in edit mode.
13. Write after approval.

When the Author chooses a refresh at step 5 of the guided skill flow, or after the preview tool exits with code 3, the skill SHALL use the digest file it already has, start the refresh flow at step 3, and start the draft from the saved file, not from the new-character draft. When the refresh command exits with code 6 or 7, the skill SHALL relay the message, create no draft, and stop. For code 7, it SHALL point the Author to the `character-edit` skill to repair the saved file.

A scripted manual walkthrough of the skill validates these scenarios.

#### Scenario: A broken saved file stops the refresh

- **WHEN** the refresh command exits with code 7 during a refresh
- **THEN** the skill relays the message and points the Author to the `character-edit` skill
- **AND** it creates no draft

#### Scenario: A refresh chosen at the id step reuses the digest

- **WHEN** the Author confirms the id `urven` at step 5, `static/characters/urven.yaml` exists, and the Author chooses a refresh
- **THEN** the skill runs the refresh command with the digest file it already has
- **AND** it does not run the digest tool again

#### Scenario: A private character stops the refresh

- **WHEN** the digest tool exits with code 2 during a refresh
- **THEN** the skill tells the Author to set the character to Public and retry
- **AND** it creates no draft

#### Scenario: The steps run in order

- **WHEN** the Author refreshes Sunny
- **THEN** the skill shows the match list before any suggested change
- **AND** it offers the new pools before it shows any row match
- **AND** it reports what was not checked before it offers other section changes
- **AND** it runs the preview tool only after it has offered other section changes

### Requirement: A refresh changes only the accepted values

In the value refresh and the row refresh, the skill SHALL change the draft with exact text edits, on the lines of the accepted values, the added pools and the rows with accepted pills only. In a row, it SHALL replace only the text of each accepted pill with its new pill text, and SHALL keep the rest of the row's body and its title. It SHALL keep every comment, section, link and identity field other than `level`, and the layout of every entry it does not change. Only "A refresh offers other section changes" MAY then change a section the Author names.

A scripted manual walkthrough of the skill validates these scenarios.

#### Scenario: Only the accepted lines change

- **WHEN** the Author accepts a new level and a new Wisdom, and declines every other suggestion
- **THEN** a line diff of the saved file and the draft shows only the `level` line and the Wisdom value line
- **AND** the edit preview shows no lost-comment warning

#### Scenario: An accepted pill changes only the pill

- **WHEN** Gimdak's saved row `🔨 Warhammer` has the body `"Smash! [[d20+8]] to hit, [[1d8+5]] damage — and you can push them back 10 feet"`, and the Author accepts the new pill `[[d20+9]]` and declines `[[1d8+6]]`
- **THEN** the draft's row body is `"Smash! [[d20+9]] to hit, [[1d8+5]] damage — and you can push them back 10 feet"`
- **AND** a line diff of the saved file and the draft shows only that body line

### Requirement: A refresh reports what it did not check

Before it offers other section changes, the skill SHALL tell the Author:
- each entry left with no fact, as not checked
- each `unknown` entry, with the digest's reason, as not checked
- each `not-shown` pool, as kept and not checked
- each row pill with the status `not-checked`, with its section, its row and why, as kept and not checked; for `unknown`, the digest's reason, and for `skills-differ`, each skill's bonus

A scripted manual walkthrough of the skill validates these scenarios.

#### Scenario: An unmatched pool is listed

- **WHEN** the Author leaves Gimdak's `Free Divine Smite` pool with no fact
- **THEN** the skill lists `Free Divine Smite` as not checked

#### Scenario: Section-row numbers are named

- **WHEN** the skill finishes the row refresh of Sunny, and the Author left the row `Attack` with no match
- **THEN** it lists the row's `[[d20+6]]` and `[[2d6+4]]` pills as kept and not checked, because the row has no match
- **AND** it does not say that numbers in section rows are not refreshed

#### Scenario: An irregular pill is listed

- **WHEN** Sunny's row `Land's Aid` has the pill `[[DC16 Con]]`
- **THEN** the skill lists `[[DC16 Con]]` in `Your Turn`, row `Land's Aid`, as kept and not checked, because it is not in a form the refresh changes

#### Scenario: Skills with different bonuses are listed

- **WHEN** the Author matches Gimdak's row `👑 Royal Voice` to Persuasion and Intimidation, and the digest gives Persuasion +6 and Intimidation +7
- **THEN** the skill lists the row's `[[+6]]` pill as not checked
- **AND** it names Persuasion +6 and Intimidation +7, so the Author can split the row with `character-edit`

## ADDED Requirements

### Requirement: Refresh report row facts

The refresh report SHALL have a `rowFacts` list: one item for each digest action, spell, skill and `spellcasting` entry, in that order, each kind in digest order. Each item SHALL have:
- `fact`: its key, `action:<name>`, `spell:<name>`, `skill:<name>` or `spellcasting:<className>`, with the digest's spelling
- `kind`: `action`, `spell`, `skill` or `spellcasting`
- `name`: the digest's name, or the class name for a `spellcasting` entry
- a number field for each kind of number the item has: `toHit`, `damage` and `saveDc` for an action; `toHit`, `damage`, `healing` and `saveDc` for a spell; `bonus` for a skill; `toHit`, from the spell attack, and `saveDc` for a `spellcasting` entry

A number field SHALL hold the digest value, copied as it is. It SHALL be `null` when the digest cannot read the number, and the item SHALL then have the digest's reason for it under `reasons`, such as `reasons.damage`. An item SHALL have no field for a number the digest gives as `null` with no reason: the item has no number of that kind. When two items of one kind have the same name, the report SHALL keep only the first of them.

A spell's numbers SHALL come from one of its cast ways: the way with the earliest status in the order `cantrip`, `always`, `granted`, `prepared`, `not-prepared`, and the first of them in digest order when several share that status.

#### Scenario: A weapon action

- **WHEN** the digest has the action Warhammer with to-hit 9, damage `1d8+6` and no save
- **THEN** `rowFacts` holds an item with `fact` `action:Warhammer`, `kind` `action`, `toHit` 9 and `damage` `1d8+6`
- **AND** the item has no `saveDc` field

#### Scenario: An unknown damage

- **WHEN** the digest gives Urven's Unarmed Strike a `damage` of `null` with a reason
- **THEN** its item has `damage` `null` and `reasons.damage` with that reason

#### Scenario: A spellcasting summary entry

- **WHEN** the digest's `spellcasting` list holds Paladin with spell attack 7 and save DC 15
- **THEN** `rowFacts` holds an item with `fact` `spellcasting:Paladin`, `kind` `spellcasting`, `toHit` 7 and `saveDc` 15

#### Scenario: A spell takes the numbers of its first way

- **WHEN** the digest's spell Command has a `granted` way with save DC 14, then a `prepared` way with save DC 15
- **THEN** the item `spell:Command` has `saveDc` 14

### Requirement: Refresh report rows

The refresh report SHALL have a `rows` list: one item for each section row that the app would render, in the order the app renders them. Each item SHALL have:
- `key`: the section's place and the row's place among those the app renders, both counted from 1, as `<section>.<row>`, such as `2.3`
- `section`: the section's title
- `title`: the row's title, when it has one
- `body`: the row's body, as the file holds it
- `suggested`: the fact keys that the name rule of "Row match suggestion" gives, as a list
- `match`: the fact keys the row is matched to, as a list: the row's list in the matches file when `--matches` is given, otherwise `suggested`
- `pills`: one item for each pill in the body, in body order, as "Row pills" says

#### Scenario: Rows follow the rendered order

- **WHEN** Urven's saved file has a `Your Turn` section with four rows and a `Strengths` section with four rows
- **THEN** `rows` holds eight items, with the keys `1.1` to `1.4` and `2.1` to `2.4`

#### Scenario: A row the app would not render is left out

- **WHEN** a saved section's second row has no `body`
- **THEN** `rows` holds no item for that row
- **AND** the section's next row has the key `<section>.2`

#### Scenario: A row with no pills

- **WHEN** Gimdak's row `🤝 Warding Bond` has no pill
- **THEN** its item has an empty `pills` list

### Requirement: Row match suggestion

The report SHALL suggest a match for a row with a title by this name rule. It SHALL remove the characters before the title's first letter or digit, and compare the rest with each item name in `rowFacts`, ignoring case and extra spaces.
- When the rest is `cast a spell` and the digest's `spellcasting` list is not empty, `suggested` SHALL hold the key of the `spellcasting` entry for the class with the highest level, or the first such entry when several share that level.
- Otherwise, when the rest equals the name of exactly one item, `suggested` SHALL hold that item's key.
- Otherwise `suggested` SHALL be empty.

A row with no title SHALL have an empty `suggested` list.

#### Scenario: An emoji title matches a weapon action

- **WHEN** Gimdak's row is titled `🔨 Warhammer` and the digest has one item named Warhammer, an action
- **THEN** the row's `suggested` is `["action:Warhammer"]`

#### Scenario: A Cast a Spell row matches the spellcasting summary

- **WHEN** Sunny's row is titled `Cast a Spell` and the digest's `spellcasting` list holds one entry, for Druid
- **THEN** the row's `suggested` is `["spellcasting:Druid"]`

#### Scenario: A renamed row has no suggestion

- **WHEN** Sunny's row is titled `👀 Spotting Things`
- **THEN** the row's `suggested` is empty

#### Scenario: A name that two items share has no suggestion

- **WHEN** a row is titled `⚡ Divine Smite`, and the digest has an action and a spell both named Divine Smite
- **THEN** the row's `suggested` is empty

### Requirement: Row matches file

A matches file SHALL be one JSON object. Each key SHALL be a row `key` from the report, and each value SHALL be a list of fact keys from `rowFacts`. An empty list means the row matches no item. A list with more than one key SHALL hold only `skill:` keys. A row whose key is not in the file SHALL have an empty `match` list. The refresh command SHALL exit with code 4 for a file that breaks one of these rules, and its message SHALL name the matches file and the key at fault.

#### Scenario: The Author matches a renamed row

- **WHEN** the matches file is `{"1.1": ["skill:Perception"]}` and Sunny's row `1.1` is `👀 Spotting Things`
- **THEN** that row's `match` is `["skill:Perception"]`
- **AND** every other row's `match` is empty

#### Scenario: Several skills in one row

- **WHEN** the matches file gives Gimdak's row `👑 Royal Voice` the list `["skill:Persuasion", "skill:Intimidation"]`
- **THEN** that row's `match` holds both keys

#### Scenario: Two kinds in one row

- **WHEN** the matches file gives a row the list `["action:Warhammer", "skill:Athletics"]`
- **THEN** the refresh command exits with code 4
- **AND** its message names the matches file and that row's key

#### Scenario: An unknown fact key

- **WHEN** the matches file gives a row the list `["spell:Fireball"]`, and `rowFacts` has no `spell:Fireball` item
- **THEN** the refresh command exits with code 4
- **AND** its message names the matches file and `spell:Fireball`

#### Scenario: An unknown row key

- **WHEN** the matches file has the key `9.9`, and the report has no row with that key
- **THEN** the refresh command exits with code 4
- **AND** its message names the matches file and `9.9`

### Requirement: Row pills

The report SHALL find each pill in a row's body as the app finds it: `[[`, up to the next `]]`, with text inside that is not empty after trimming. Each pill item SHALL have:
- `text`: the pill exactly as the body holds it, with its brackets
- `form`, from the trimmed text inside the brackets:
  - `bonus`: a `+` or `-` and digits, such as `+6`
  - `toHit`: `d20`, a `+` or `-` and digits, such as `d20+8`
  - `dice`: digits, `d`, digits, and an optional `+` or `-` and digits, such as `2d10` or `1d8+5`
  - `dc`: `DC`, one space and digits, such as `DC 14`
  - `other`: any other text, such as `DC16 Con`, `2d8 + 5` or `+d4`
- `status`: `same`, `differs` or `not-checked`, as "Row pill status" says

#### Scenario: Pills in a Your Turn row

- **WHEN** a row's body is `"Smash! [[d20+8]] to hit, [[1d8+5]] damage"`
- **THEN** its `pills` are `[[d20+8]]` with form `toHit` and `[[1d8+5]]` with form `dice`, in that order

#### Scenario: Pills the refresh does not change

- **WHEN** Sunny's row `Help` holds the pills `[[2d8 + 5]]` and `[[+d4]]`
- **THEN** both pills have the form `other`

### Requirement: Row pill status

The report SHALL give each pill the status `not-checked`, with a `why` field, in the first of these cases that applies:
1. `irregular`: the pill's form is `other`.
2. `no-match`: the row's `match` list is empty.
3. `same-form`: the row has another pill of the same form.
4. `no-number`: no matched item has a number field for the pill's form ("Row pill numbers").
5. `two-numbers`: a `dice` pill's item has both a `damage` and a `healing` field.
6. `unknown`: the number is `null`. The pill SHALL have the item's reason as `reason`.
7. `skills-differ`: the row matches several skills whose bonuses are not all equal. The pill SHALL have `bonuses`: a list with one `{ "name": <skill name>, "bonus": <bonus> }` object for each matched skill, in the order of the row's `match` list.

Otherwise the pill SHALL have the status `same` when its number equals the D&D Beyond number, and `differs` when it does not, and SHALL have `dndBeyond`, the D&D Beyond number or dice string. A `differs` pill SHALL also have `suggested`: the new pill text, in the pill's form, with the D&D Beyond value copied as it is. The report SHALL NOT compute a game rule.

#### Scenario: A to-hit that differs

- **WHEN** Gimdak's row `🔨 Warhammer` matches `action:Warhammer`, its pill is `[[d20+8]]`, and the item's `toHit` is 9
- **THEN** the pill has `status` `differs`, `dndBeyond` 9 and `suggested` `[[d20+9]]`

#### Scenario: A damage that is the same

- **WHEN** the same row's pill is `[[1d8+5]]` and the item's `damage` is `1d8+5`
- **THEN** the pill has `status` `same`

#### Scenario: A pill in a row with no match

- **WHEN** Sunny's row `Attack` has an empty `match` list and the pill `[[d20+6]]`
- **THEN** the pill has `status` `not-checked` and `why` `no-match`

#### Scenario: A Cast a Spell row with a damage pill

- **WHEN** Sunny's row `Cast a Spell` matches `spellcasting:Druid` and holds the pill `[[2d6+4]]`
- **THEN** that pill has `status` `not-checked` and `why` `no-number`

#### Scenario: An unknown damage

- **WHEN** Urven's row `👊 Attack` matches `action:Unarmed Strike`, its pill is `[[1d8+5]]`, and the item's `damage` is `null` with a reason
- **THEN** the pill has `status` `not-checked`, `why` `unknown` and that reason

#### Scenario: Two pills of one form

- **WHEN** a matched row holds the pills `[[DC 14]]` and `[[DC 15]]`
- **THEN** both pills have `status` `not-checked` and `why` `same-form`

#### Scenario: Several skills with different bonuses

- **WHEN** a row matches `skill:Persuasion` and `skill:Intimidation`, the digest gives Persuasion +6 and Intimidation +7, and its pill is `[[+6]]`
- **THEN** the pill has `status` `not-checked` and `why` `skills-differ`
- **AND** its `bonuses` is `[{ "name": "Persuasion", "bonus": 6 }, { "name": "Intimidation", "bonus": 7 }]`

#### Scenario: A dice pill with damage and healing

- **WHEN** a row matches a spell whose item has both a `damage` and a `healing` field, and its pill is `[[2d8+4]]`
- **THEN** the pill has `status` `not-checked` and `why` `two-numbers`

#### Scenario: Several skills with one bonus

- **WHEN** a row matches `skill:Persuasion` and `skill:Intimidation`, both with bonus 7, and its pill is `[[+6]]`
- **THEN** the pill has `status` `differs` and `suggested` `[[+7]]`

#### Scenario: A negative bonus keeps its sign

- **WHEN** a row's pill is `[[+1]]` and its matched skill's bonus is -1
- **THEN** the pill's `suggested` is `[[-1]]`

### Requirement: Row pill numbers

A pill SHALL take its number from the matched item by its form:
- `bonus`: the `bonus`
- `toHit`: the `toHit`
- `dc`: the `saveDc`
- `dice`: the `damage`, or the `healing` when the item has a `healing` field and no `damage` field

The report SHALL compare a `bonus`, `toHit` or `dc` pill as a number, and a `dice` pill as text, with the trimmed text inside the brackets. A `suggested` pill SHALL be `[[+N]]` or `[[-N]]` for a bonus, `[[d20+N]]` or `[[d20-N]]` for a to-hit, `[[DC N]]` for a save DC, and `[[<the D&D Beyond dice string>]]` for dice. A zero SHALL be written with `+`, such as `[[+0]]` or `[[d20+0]]`.

#### Scenario: A healing spell

- **WHEN** a row matches the spell Cure Wounds, whose item has `healing` `2d8+5` and no `damage` field, and its pill is `[[2d8+4]]`
- **THEN** the pill has `status` `differs` and `suggested` `[[2d8+5]]`

#### Scenario: A save DC pill

- **WHEN** Gimdak's row `🗣️ Command` matches `spell:Command`, its pill is `[[DC 14]]`, and the item's `saveDc` is 15
- **THEN** the pill's `suggested` is `[[DC 15]]`

### Requirement: A refresh confirms each row match

In the row-refresh step, before it suggests a pill change, the skill SHALL show the Author each row with a pill whose form is not `other`: its section, its title or body, and its `suggested` match. For a row with an empty `suggested` list, it SHALL suggest one item from `rowFacts`, several skills, or no item, with a short reason. The Author SHALL confirm or change each match. The skill SHALL NOT use a suggested match until the Author confirms it. It SHALL then write the confirmed matches to `.workspace/edit/<id>.matches.json` and run the refresh command again with `--matches` for that file. When no row has a pill whose form is not `other`, the skill SHALL skip the row-refresh step: it asks for no match, writes no matches file and does not run the refresh command again.

A scripted manual walkthrough of the skill validates these scenarios.

#### Scenario: A renamed skill row

- **WHEN** Sunny's row `👀 Spotting Things` has an empty `suggested` list
- **THEN** the skill suggests `skill:Perception` for it, with a reason
- **AND** it uses that match only after the Author confirms it

#### Scenario: A sheet with no row to match

- **WHEN** no row of the saved sheet has a pill whose form is not `other`
- **THEN** the skill asks for no row match
- **AND** it writes no matches file and does not run the refresh command again

#### Scenario: A row with only irregular pills is not shown

- **WHEN** Sunny's row `Help` holds only the pills `[[2d8 + 5]]` and `[[+d4]]`
- **THEN** the skill does not ask the Author to match that row

### Requirement: A refresh suggests each pill difference

After the second refresh report, the skill SHALL suggest each pill with the status `differs`, with its row, its old text and its `suggested` text, such as `[[d20+8]] → [[d20+9]]`. The Author MAY keep the saved pill for any suggestion. The skill SHALL take each new pill text from `suggested` as it is, and SHALL NOT compute a number or write a pill in another form.

A scripted manual walkthrough of the skill validates these scenarios.

#### Scenario: The Author keeps a saved pill

- **WHEN** the report suggests `[[1d8+6]]` for Gimdak's `[[1d8+5]]` and the Author keeps it
- **THEN** the draft's `🔨 Warhammer` row still holds `[[1d8+5]]`
