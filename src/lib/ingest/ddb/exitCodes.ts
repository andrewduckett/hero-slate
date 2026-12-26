/**
 * The ingest tools' exit codes, from the spec's table.
 *
 * | Code | Meaning                                                          | Tools           |
 * |------|-------------------------------------------------------------------|-----------------|
 * | 0    | Success                                                          | all             |
 * | 1    | The draft has at least one error                                 | preview, write  |
 * | 2    | The character is private, or the service refused access          | digest          |
 * | 3    | The target character file already exists (new-character mode)    | preview, write  |
 * | 4    | The character reference is unreadable, or the character does not | digest, refresh |
 * |      | exist; for refresh, no `--digest` file is given, the digest file  |                 |
 * |      | cannot be read as JSON, `--matches` is given with no file, or the |                 |
 * |      | matches file cannot be read as JSON or breaks a rule of "Row      |                 |
 * |      | matches file"                                                     |                 |
 * | 5    | A network failure, or a response the digest tool cannot read     | digest          |
 * | 6    | The target character file does not exist (edit mode), or the     | preview, write, |
 * |      | saved file does not exist (refresh)                               | refresh         |
 * | 7    | The saved character file is not a readable character file, or    | refresh         |
 * |      | the id is `manifest` or outside the character id grammar          |                 |
 */
export const EXIT_CODES = {
	success: 0,
	draftHasErrors: 1,
	characterPrivate: 2,
	targetExists: 3,
	referenceUnreadable: 4,
	fetchFailed: 5,
	characterMissing: 6,
	savedUnreadable: 7
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];
