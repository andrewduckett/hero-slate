<!-- Make each record link identify the decision so a reader can find its rationale. Keep this manifest separate from the records themselves. -->

# ADR Review Manifest

- Status: completed
- Review date: 2026-12-25

## Review Summary

ADR review completed for this change. No decision needs a new record:

- **The report pairs pills with numbers, and the Author's matches go back
  in a file** (design.md D-1). This applies record 0009 as it stands:
  tested tools compute the numbers, and the agent and the Author make the
  choices. The save still goes through edit mode, as record 0013 (edit
  mode) requires. Neither record changes.
- **The row rules in one module, the report shape, the pill forms and the
  matches-file checks** (D-2 to D-6) live in code and in the specs, and
  tests pin them. A reader learns them from the code, and changing them
  costs little.
- **The skill's new row-refresh step** (D-7) is agent instructions, cheap
  to reword.
- **The preview still does not cross-check section pills** (brainstorm
  D6). It is a requirement, not a fork between approaches.

## In-Force ADRs Reviewed

- [0001. Static-first SvelteKit on Cloudflare Workers](../../../docs/decisions/0001-static-first-sveltekit-on-cloudflare-workers.md)
- [0002. Character data behind a provider interface](../../../docs/decisions/0002-character-data-behind-a-provider-interface.md)
- [0003. Per-device state behind a key-value store interface](../../../docs/decisions/0003-per-device-state-behind-a-key-value-store-interface.md)
- [0004. Rich-text rendered as a token tree, not an HTML string](../../../docs/decisions/0004-rich-text-rendered-as-token-tree-not-html-string.md)
- [0005. Self-hosted fonts, with no third-party requests from the sheet](../../../docs/decisions/0005-self-hosted-fonts-no-third-party-requests.md)
- [0006. Palette tokens separate fills from marks](../../../docs/decisions/0006-palette-tokens-separate-fills-from-marks.md)
- [0007. Colour marks meaning, not identity](../../../docs/decisions/0007-colour-marks-meaning-not-identity.md)
- [0008. Theme mode: an explicit choice layered over the device preference](../../../docs/decisions/0008-theme-mode-an-explicit-choice-over-the-device-preference.md)
- [0009. Ingest: tools compute the facts, the agent writes the sheet](../../../docs/decisions/0009-ingest-tools-compute-facts-the-agent-writes-the-sheet.md) (its no-overwrite rule is superseded by 0013, edit mode)
- [0010. Recorded fixtures carry no personal data](../../../docs/decisions/0010-recorded-fixtures-carry-no-personal-data.md)
- [0011. Self-hosted Renovate owns every dependency update, and Dependabot only raises alerts](../../../docs/decisions/0011-self-hosted-renovate-owns-dependency-updates.md)
- [0012. Avatar images are named after the character, located by the provider](../../../docs/decisions/0012-avatar-images-are-named-after-the-character.md)
- [0013. Character work pull requests are marked by a `char:` title prefix](../../../docs/decisions/0013-character-work-pull-requests-are-marked-by-a-char-title-prefix.md)
- [0013. Edits to an existing sheet go through the write tool's edit mode](../../../docs/decisions/0013-edits-to-a-sheet-go-through-the-write-tool.md)

## New Durable ADRs Created

- None - no major durable architectural decisions were introduced.
