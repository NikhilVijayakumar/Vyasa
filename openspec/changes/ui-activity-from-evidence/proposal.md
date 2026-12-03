# Proposal

## Why

Active or inactive is decided by evidence now (change `be-activity-from-evidence`): the last commit and the last file change against a per-workspace window, two weeks by default, with the owner's mark as an override. The dashboard still treats activity as something to mark, with a "decide" list and fixed 90 and 30 day rules, and the owner has no place to set the window.

## What Changes

- **Workspace setting**: the workspace page shows the **activity window in days** (default 14) with a field and Save; the Analysis filter bar shows the window in force for the selected workspace.
- **Activity tab**: shows the automatic result (active, inactive, unknown, with the evidence and its age per repository), the **overrides** (repositories whose mark differs from the evidence) and **Clear override** per repository and for all overrides. The "decide" list and the suggestion buttons go.
- **Rules**: "Marked active but idle" and "Marked inactive but recently active" now compare the mark with the evidence using the workspace window; "Active or inactive not decided" is removed; reasons say "no commit or file change for 40 days (window 14)".
- **Figures**: Overview tiles and filters use the effective activity; an "Unknown activity" tile replaces "Not marked".
- Not included: backend work, rules per workspace.

## Capabilities

### New Capabilities

### Modified Capabilities
- `analysis-dashboard`: the activity decision requirement is replaced by derived activity with overrides and a workspace window.

## Impact

- `UI/src/renderer/analysis/` (`health.ts`, `tabs.tsx`, `aggregate.ts`, `rows.ts`, `FilterBar.tsx`), `UI/src/renderer/desktop.tsx` (workspace page setting), `UI/src/main/commands.ts` and `preload.ts` (`vyasa:workspace-activity-days`), `src.tsx` strings, tests, `docs/usage.md`.
- Depends on `be-activity-from-evidence`. With an older backend the setting is hidden and activity shows the mark only.
