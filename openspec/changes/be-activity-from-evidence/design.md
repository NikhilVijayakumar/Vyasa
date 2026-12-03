# Design: be-activity-from-evidence

## Knowledge References

`knowledge/concepts/local-repository-activity.md`, `field-ownership.md`, `deterministic-extraction.md`.

## Approach

- **File change time**: `adapters/filesystem/checkout_walk.py` records the newest `st_mtime` of each listed file (one `os.stat` per file, within the existing entry cap), skipping times beyond now plus one day; `WalkResult.newest`. `scan_checkout` returns it as `last_change_at`; `LanguageOutcome` carries it; `_store_languages` writes it.
- **Setting**: `application/configuration/workspace_settings.py` (`read_days`, `write_days`, validation) over the `workspace_settings` table; `operations.workspace_set_activity_days` checks the root is configured (`selected_root`); `workspaces()` lists `activity_days`; runtime action and CLI command.
- **Effective activity in SQL**: `application/query.py` gains `effective_activity_sql(connection)` returning the expression and a flag for schema level; `project_filter` uses it for the `activity` filter, `search_projects` and `get_project` select it with the mark and source, `analysis.list_repos` selects the same expression and the extra columns. Below schema 18 the expression is the mark only.
- **Clearing**: `operations.set_activity` accepts `auto` and stores NULL.
- **Evidence order**: `MAX(last_commit_at, last_change_at)` (ISO strings compare correctly), else `last_activity_at`; the window boundary is computed in SQL from `now` so the answer moves with time without a rescan.

## Decisions

- **Derive on read, never store the derived value**: the window and the clock change the answer; storing it would make it stale and a scan could overwrite a human decision.
- **Setting in the index database**, like the activity mark already is (`projects.activity`), so the filter can be one SQL expression. Alternative (a file next to workspace names) rejected: SQL cannot see it.
- **File change time and commit time, not the reflog**, as the owner asked; the reflog time stays as a last resort.
- **`activity` becomes effective, `activity_mark` keeps the mark**: one meaning everywhere a person looks, the old value still available.

## Failure handling

A file that cannot be stat'ed is skipped; a failed observation records no time.

## Security and performance

At most one `stat` per listed file within the existing cap; no file opened; no path returned.

## Verification

pytest: newest time (future, excluded folders, no files), storage and unknown for old observations, the window per workspace, mark override and `auto`, evidence order, filter parity across search, analysis and usage, validation, migration, real-data check on a copy of the live data.
