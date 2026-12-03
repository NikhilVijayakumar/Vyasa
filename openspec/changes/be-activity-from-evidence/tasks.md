# Tasks: be-activity-from-evidence

## Prerequisite

- [x] 0.1 Migration `0018_activity_from_evidence.sql` (`last_change_at`, `workspace_settings`); migration-chain test.

## Vertical slices

- [x] 1.1 Newest file change time in the walk and the observation (future times ignored, excluded folders skipped, unknown for old observations); tests with temporary files and `os.utime`.
- [x] 1.2 Workspace setting: storage, validation (1 to 3650, configured root), `workspace.list` field, `workspace.set_activity_days`, `vyasa workspace set-activity-days`, capability `workspace_settings`; tests including per-workspace values.
- [x] 1.3 Effective activity expression and its use by `project_filter`, `search_projects`, `get_project` (fields `activity`, `activity_mark`, `activity_source`); `project.set_activity auto`; tests for each scenario, filter parity, older schema reads.
- [x] 1.4 `analysis.repos` rows (`last_change_at`, `activity_days`, effective activity) and the usage query filter; tests and parity.

## Verification and closeout

- [x] 2.1 Backend suite passes (1368 passed; the one pre-existing failure deselected). Real-data check on a copy of the live data (71 projects, none ever marked): before a scan all unknown; after a scan with the default 14 days 9 active and 62 inactive; windows of 7, 30 and 90 days give 7, 16 and 27 active; 71 have a file change time and 52 a commit time. Installed CLI rebuilt; documented in `docs/cli-queries.md`.
- [x] 2.2 `openspec validate be-activity-from-evidence --strict`; security pass by inspection; archive after merge to `develop`.
