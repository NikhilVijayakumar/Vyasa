# Tasks

## 1. Commands and dependency

- [x] 1.1 Add `@mui/x-charts` (v8, matching MUI 7) to `UI/package.json`; verify with `npm install`, `npm run typecheck` and a small chart rendering in the built app.
- [x] 1.2 In `commands.ts`: share the project-filter validation between `vyasa:search` and the new `usage:refresh`, `usage:summary`, `usage:query` (`group_by`, `from`, `to`, `agent`, filters); verify with new cases in `tests/commands.test.cjs` (valid payloads, unknown `group_by`, bad date, bad filter, origin `local` mapping, no renderer-supplied action).

## 2. Analysis module

- [x] 2.1 Pure helpers (`renderer/analysis/model.ts`): filter set to request payload, date preset to range, rows to chart series, number and cost formatting, saved-filter read/write with failure fallback; verify with unit tests (saved filters survive a round trip, a throwing store, empty save removes the key).
- [x] 2.2 Extract `ProjectFilterFields` from `filtersFor` and use it on the Workspaces page; verify the search payload is unchanged (test) and `npm run typecheck` passes.
- [x] 2.3 `AnalysisPage`: header with Refresh, last-refreshed and cost note; filter icon with expand arrow, panel with Apply, Save, Clear, active chips; date presets and range; states for loading, no index, no `agent_usage`, never refreshed and no match; verify by rendering each state in a component test or the Electron harness.
- [x] 2.4 Perspectives: Overview (tiles, daily line, top-10 bar), By repo (with repository detail), By agent (pie), By model (bar), By time (line), By workspace (bar), each with its table; verify with a test that a perspective's table and chart receive the same rows and an Electron harness run against a fixture index.
- [x] 2.5 Route the Analysis entry and "Token usage" to `AnalysisPage`; remove the "no data" stub; strings in `src.tsx`; verify by navigation in the harness.

## 3. Verification

- [ ] 3.1 `npm test`, `npm run typecheck` and `npm run build` pass (done); Electron journey `tests/analysis-electron.cjs` passes (done: refresh, six tabs, repo detail, filters apply/save/clear, `aria-expanded`, charts hidden from assistive technology with the table as alternative). Still to do: a keyboard-only pass of the filter control and a manual look at the page against real usage. Note: `tests/project-scan-electron.cjs` already fails before this change (it expects a project list on the first page).
- [x] 3.2 `openspec validate ui-workspace-analysis --strict`; update `docs/requirements/workspace-analysis/requirement.md` status and the usage guide; closeout.

## Workflow follow-up

- Archive after merge to `develop`; propose `be-usage-by-technology` if the technology perspective is wanted.
