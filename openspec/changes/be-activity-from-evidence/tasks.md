# Tasks: be-activity-from-evidence

## Prerequisite

- [ ] 0.1 Migration `0018_activity_from_evidence.sql` (`last_change_at`, `workspace_settings`); migration-chain test.

## Vertical slices

- [ ] 1.1 Newest file change time in the walk and the observation (future times ignored, excluded folders skipped, unknown for old observations); tests with temporary files and `os.utime`.
- [ ] 1.2 Workspace setting: storage, validation (1 to 3650, configured root), `workspace.list` field, `workspace.set_activity_days`, `vyasa workspace set-activity-days`, capability `workspace_settings`; tests including per-workspace values.
- [ ] 1.3 Effective activity expression and its use by `project_filter`, `search_projects`, `get_project` (fields `activity`, `activity_mark`, `activity_source`); `project.set_activity auto`; tests for each scenario, filter parity, older schema reads.
- [ ] 1.4 `analysis.repos` rows (`last_change_at`, `activity_days`, effective activity) and the usage query filter; tests and parity.

## Verification and closeout

- [ ] 2.1 Backend suite passes; real-data check on a copy of the live data (counts of active, inactive and unknown before and after a scan, with default and changed windows); rebuild the installed CLI; document in `docs/cli-queries.md`.
- [ ] 2.2 `openspec validate be-activity-from-evidence --strict`; security pass by inspection; archive after merge to `develop`.
