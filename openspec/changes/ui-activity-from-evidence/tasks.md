# Tasks

## 1. Pure modules

- [ ] 1.1 `health.ts`: `evidenceOf`, window-based `active-idle` and `inactive-recent` with reasons, remove `unmarked` and `suggest`; verify in `tests/analysis-health.test.cjs` (window boundaries for several windows, mark versus evidence, no evidence is unknown, missing fields from an older backend).
- [ ] 1.2 `rows.ts` and `aggregate.ts`: new row fields; activity buckets use the evidence; verify in `tests/analysis-aggregate.test.cjs`.

## 2. Interface

- [ ] 2.1 Workspace page: activity window field with validation and Save; main-process command `vyasa:workspace-activity-days` and preload entry; hidden without `workspace_settings`; verify in `tests/commands.test.cjs` and the Electron journey.
- [ ] 2.2 Activity tab: automatic result, overrides that disagree, Clear override (single and all with confirm), remove the decide section; project details buttons become overrides with a clear option; strings; verify in the Electron journey.
- [ ] 2.3 Overview tiles and filter bar (window shown for the selected workspace, "Unknown activity" tile); verify in the Electron journey.

## 3. Verification

- [ ] 3.1 Extend `tests/analysis-dashboard-electron.cjs` (window change flips a repository from inactive to active, override and clear); `npm test`, typecheck, build; `docs/usage.md`; `openspec validate ui-activity-from-evidence --strict`; rebuild the installed CLI before a manual look.
