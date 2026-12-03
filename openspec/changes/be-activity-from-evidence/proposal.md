# Change Proposal: be-activity-from-evidence

- **Change ID:** `be-activity-from-evidence` — branch `feature/activity-from-evidence` (roadmap phase P1)
- **Requirement package:** `docs/requirements/repo-analysis/requirement.md`, section 3b

## Why

Active or inactive exists only as a mark the owner sets by hand; on the real index none of the 64 repositories is marked, so every activity figure and filter says "unknown". Vyasa already knows when each repository last saw a commit; it can also see when files last changed. Activity should be derived from that evidence, with a window the owner controls per workspace, and the owner's mark kept as an override.

## What Changes

- **activity-from-evidence** (new): **effective activity** = the owner's mark if set, else derived: active when the newest of the last commit time and the last file change time is within the workspace's window, inactive when older, unknown without evidence. The window is `activity_days` per workspace, default 14, from 1 to 3650.
- The scan records the **last file change** (newest file modification time found in the walk, ignoring times in the future) on the observation. Migration `0018`.
- A **workspace setting** `activity_days`, stored in the index database (table `workspace_settings`), read by `workspace.list`, written by `workspace.set_activity_days` and `vyasa workspace set-activity-days`.
- `project.set_activity` accepts `auto` to clear the mark.
- The `activity` filter of `project.search`, `analysis.repos` and the usage query, and the `activity` field of results, mean the effective activity; results also carry `activity_mark` and `activity_source` (`mark`, `evidence`, `none`). `analysis.repos` rows carry `last_change_at` and `activity_days`.
- Excluded: any UI (change `ui-activity-from-evidence`), reading file contents or per-file history beyond the newest modification time, a global default setting, rules-based windows.

## Knowledge References

- `knowledge/concepts/local-repository-activity.md` (updated: derived activity and override)
- `knowledge/concepts/field-ownership.md`, `deterministic-extraction.md`, `freshness-and-staleness.md`

## Risks

- File modification times move when a checkout is pulled or restored from a backup: the commit time and the window soften this, and the evidence sources are reported.
- Existing indexes have no file-change time until rescanned: activity then rests on the commit time only, or is unknown.
- The meaning of `activity` in results changes from "the mark" to "the effective value": `activity_mark` keeps the old value.

## Open Questions

None blocking.
