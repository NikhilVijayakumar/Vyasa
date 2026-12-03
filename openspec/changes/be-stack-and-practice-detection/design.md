# Design: be-stack-and-practice-detection

## Knowledge References

`knowledge/concepts/repository-analysis-facts.md`, `deterministic-extraction.md`, `untrusted-content.md`.

## Approach

- **Catalogue**: `technologies.json` version 2; `domain/frameworks.py` `TechnologyEntry` gains `files: tuple[str, ...]`; `load_registry` validates them (root names without separators, `*.ext` patterns, or one `dir/name`), and the registry adds `entries_with_files`. Categories get a `stack` flag read from a `categories` object.
- **File detection**: `application/scanning/frameworks.py` gains `technologies_of_files(files, registry)`, run on the walked relative file paths (already in hand in `detect_frameworks`), merged with the dependency results (one entry per key; if both match, `detected_by` lists both: stored as the stronger `dependency`, with the file path added to the sources). Stored by the existing `_store_frameworks` with `detected_by`.
- **Markers**: `domain/markers.py` adds `E2E_TESTS`, `UI_MOCKUPS`, rule fields with defaults, checks over files and directories at any depth (case-folded names, `fnmatch` patterns), `MARKER_SINCE` entries (3), `markers.json` version 3. The `tests` marker is unchanged, so e2e files can also match it; the facts keep both.
- **Languages**: `file_types.json` gains `.gd` → GDScript; version 3.
- **Facts**: `analysis.repos` computes `primary_language` from `checkout_languages.files` (status `files_detected`) of the current observation, ties by name; the marker dictionary grows to eleven.
- **Technology list**: `technologies()` in operations returns `stack` and `detected_by` per entry.
- **Migration `0016`** as in the contract (the `checkout_markers` rebuild pattern of `0015`).

## Decisions

- **Project files from names, not contents**, for engines: the three engines have unambiguous project file names, and reading project files would parse untrusted formats for no gain.
- **`stack` on the category, not each entry**: one decision per kind of technology; an entry can still override later.
- **E2E marker separate from `tests`**: e2e files usually match test patterns too; keeping `tests` unchanged avoids rewriting history, and the dashboard shows both.
- **No guessing "UI repo" in the backend**: the client decides from technology categories (ui, desktop, mobile) so the rule can change without a migration.

## Failure handling

A detection error for one checkout keeps the existing behaviour (failed observation, run partial). New rules never raise for odd names.

## Security and performance

Names only; no new file reads; patterns are fixed catalogue data. Linear in walked names.

## Verification

pytest: file detection for each engine and pattern (root only, not nested, not content), dependency entries for each new ecosystem entry, stack flag, GDScript, primary language (tie, none, no checkout), e2e and mockup rules (positive, negative, any depth, case), unit tests do not trigger e2e, older observation unknown for the new markers, migration `0016` keeps rows and adds the column, facts row shape, real-data smoke on a copy of the live data.
