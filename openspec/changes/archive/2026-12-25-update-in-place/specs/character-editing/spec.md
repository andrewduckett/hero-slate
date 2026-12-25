## MODIFIED Requirements

### Requirement: Some changes belong elsewhere

The skill SHALL NOT rename a character's id, delete a character, make an avatar, or refresh a sheet from D&D Beyond. When the Author asks for one, the skill SHALL say that it does not make that change and why, change no file for it, and carry on. It SHALL point to the `character-avatar` skill for an avatar and to the refresh path of the `dndbeyond-to-slate` skill for a refresh. For a rename, it SHALL say that a new id resets every device's tracked state for the character.

#### Scenario: The Author asks for a new portrait

- **WHEN** the Author asks the skill to give Sunny a new portrait
- **THEN** the skill points the Author to the `character-avatar` skill
- **AND** it changes no avatar

#### Scenario: The Author asks to rename the id

- **WHEN** the Author asks to rename the id `sunny` to `sunny-thornwood`
- **THEN** the skill says it does not rename an id, and that a rename resets every device's tracked state for Sunny
- **AND** it creates no file named `sunny-thornwood.yaml`

#### Scenario: The Author asks for a refresh from D&D Beyond

- **WHEN** the Author asks the skill to update Sunny from D&D Beyond
- **THEN** the skill points the Author to the refresh path of the `dndbeyond-to-slate` skill
- **AND** it does not name issue #41
