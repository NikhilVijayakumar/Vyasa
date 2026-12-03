# Design

## Context

`health.ts` holds the rules and the suggestion logic, `tabs.tsx` the Activity tab and its "decide" list. Rows come from `analysis.repos`; after `be-activity-from-evidence` they carry `activity` (effective), `activity_mark`, `activity_source`, `last_commit_at`, `last_change_at` and `activity_days`. See proposal.md.

## Decisions

- **Evidence in the UI**: a pure `evidenceOf(row)` returns the newest of the last commit and last file change (else the last git activity) and its kind; `ageDays` uses it. The server already decided the effective activity; the UI uses the same evidence to explain it.
- **Rules**: `active-idle` and `inactive-recent` use `row.activity_days` (not constants) and compare `activity_mark` with the evidence; `unmarked` is deleted along with `suggest`; reasons read "no commit or file change for N days (window W)".
- **Activity tab**: an automatic-result table (effective activity by age bucket, as now), the two override lists, and a "Clear override" control (single and all, with a confirm showing the count) calling `vyasa:activity` with `auto`. The decide section is removed.
- **Workspace setting**: a number field on the workspace page header (next to Rename) with Save, calling a new main-process command `vyasa:workspace-activity-days` (validated 1 to 3650, root checked in the main process like the other workspace commands); hidden when the backend lacks `workspace_settings`.
- **Figures**: tiles use `row.activity`; "Not marked" becomes "Unknown activity"; the filter bar's activity filter is already effective on the server.
- **Older backend**: rows lack the new fields; the rules treat missing evidence as unknown and the setting is hidden.

## Risks / Trade-offs

- [Mtime noise after a pull] → the evidence kind is shown so a person can see why a repository is active.
- [Meaning of the Active/Inactive buttons in project details changes to override] → their labels say "Override" and a clear option is added.

## Migration Plan

UI only; needs the rebuilt backend.

## Open Questions

None.
