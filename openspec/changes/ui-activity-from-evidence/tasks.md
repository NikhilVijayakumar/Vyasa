# Tasks

## 1. Pure modules

- [x] 1.1 `health.ts`: `evidenceOf`, window-based `active-idle` and `inactive-recent` with reasons, remove `unmarked` and `suggest`; verify in `tests/analysis-health.test.cjs` (window boundaries for several windows, mark versus evidence, no evidence is unknown, missing fields from an older backend).
- [x] 1.2 `rows.ts` and `aggregate.ts`: new row fields; activity buckets use the evidence; verify in `tests/analysis-aggregate.test.cjs`.

## 2. Interface

- [x] 2.1 Workspace page: activity window field with validation and Save; main-process command `vyasa:workspace-activity-days` and preload entry; hidden without `workspace_settings`; verify in `tests/commands.test.cjs` and the Electron journey.
- [x] 2.2 Activity tab: automatic result, overrides that disagree, Clear override (single and all with confirm), remove the decide section; project details buttons become overrides with a clear option; strings; verify in the Electron journey.
- [x] 2.3 Overview tiles and filter bar (window shown for the selected workspace, "Unknown activity" tile); verify in the Electron journey.

## 3. Verification

- [x] 3.1 Unit tests (evidence, windows, old-backend rows, buckets), command tests (`auto`, the window command with every invalid value), `npm test`, typecheck and build pass; the dashboard journey passes with controlled file times (activity from evidence, the drill-down reason, an invalid window refused, a 30-day window making a repository active, an override beating the evidence, the disagreement list, clearing the override); the usage journey passes; `docs/usage.md` updated. Not done: a keyboard-only pass over the new controls, and a manual look against the real index.
