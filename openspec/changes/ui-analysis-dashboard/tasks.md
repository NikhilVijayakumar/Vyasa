# Tasks

## 1. Commands and rows

- [x] 1.1 `analysis:repos` in `commands.ts` (shared project filters, `limit` 500, `cursor`) and the preload allowlist; verify with new cases in `tests/commands.test.cjs` (valid payload, bad filter, bad limit, nothing else forwarded).
- [x] 1.2 Row types and a paging loader (`analysis/rows.ts`): all pages, 20-page cap with a "first N" flag, stale replies dropped; verify with a unit test using a fake invoker (several pages, cap, error keeps previous rows).

## 2. Pure analysis modules

- [x] 2.1 `analysis/health.ts`: the rule table, `evaluate`, `score`, `summarize`; verify with `tests/analysis-health.test.cjs` covering every rule's pass, fail, unknown and not-applicable cases, the idle and recent limits at their boundaries, and the score examples of the spec.
- [x] 2.2 `analysis/aggregate.ts`: `groupBy` (technology, language, provider, host, organization, workspace), `practices`, `activityMatrix`, `adoption`, row ids per group; verify with `tests/analysis-aggregate.test.cjs` (multi-technology rows, none detected, unknown not counted as absent, bucket edges). Add both tests to `npm test`.

## 3. Interface

- [x] 3.1 `AnalysisShell`: filter panel moved from the usage view to the shell, tabs, rows loading, states (loading, no index, no `repo_analysis`, no match), rescan banner with the Scan action; `AnalysisPage` becomes `UsageTab` with filters as props; verify with typecheck and the Electron journey.
- [x] 3.2 Overview dashboard with tiles, issues bar, practice adoption, technologies, origin split, usage summary, every figure opening the `DrillList`; verify in the Electron journey (a tile opens the expected repositories).
- [x] 3.3 Health, Technology, Origin, Practices, Activity and Workspace tabs, each with table, chart and drill-down; verify in the Electron journey on the fixture workspace.
- [x] 3.4 Navigation: one Analysis entry; delete the Usage analysis, Technologies and Spec-driven entries, pages and the `browser` block; strings in `src.tsx`; verify with typecheck, build and that no removed key is referenced.

## 4. Verification

- [x] 4.1 Electron journey `tests/analysis-dashboard-electron.cjs` on a fixture workspace with an empty repo, a code-without-docs repo, a repo with no README, a local-only repo and a repo with a knowledge bundle: scan, open Analysis, check Overview figures, Health counts, one drill-down, filter apply and clear, the Usage tab; report anything not run.
- [ ] 4.2 `npm test`, `npm run typecheck`, `npm run build` pass (done); `docs/usage.md` updated (done); `openspec validate ui-analysis-dashboard --strict` (done). Still to do: a keyboard-only pass over the filter control and tab order, and a manual look at the dashboard against the real index. Both Electron journeys pass (`analysis-dashboard-electron.cjs`, `analysis-electron.cjs`); `tests/project-scan-electron.cjs` already failed before this work.

## Workflow follow-up

- Archive after merge to `develop`; next changes: `be-workspace-rules`, `be-rule-workflows`, `ui-workspace-rules`.
