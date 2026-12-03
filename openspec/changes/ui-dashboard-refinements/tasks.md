# Tasks

## 1. Rules, evidence and suggestions

- [ ] 1.1 `health.ts`: `why` sentences for every rule; `unmarked` becomes info and is renamed; rules `no-e2e` and `ui-no-mockups`; UI-repository helper; verify in `tests/analysis-health.test.cjs` (every `why`, unknown reasons, unmarked leaves health at 100, UI-only rules, not-applicable cases).
- [ ] 1.2 `suggest(row, now)` in `health.ts` with the 30 and 180 day limits; verify at the boundaries and for unknown git.

## 2. Stack and practices

- [ ] 2.1 `aggregate.ts`: stack, library and language groupings with kinds, fall back to the main language, "none detected"; practices gain `e2e_tests` and `ui_mockups` with not-applicable handling; verify in `tests/analysis-aggregate.test.cjs`.
- [ ] 2.2 Technology metadata (`technology:list` through the existing channel) carried in the analysis context; verify with the shell test and the typecheck.

## 3. Interface

- [ ] 3.1 Health tab: fully clickable rows with keyboard support, separate unknown control, Why column in drill-downs; verify in the Electron journey.
- [ ] 3.2 Activity tab: decision list with suggestions, Mark active / inactive and Apply suggestions (existing `vyasa:activity`), reload after marking; verify in the Electron journey on a fixture (marks saved, list shrinks, health unchanged).
- [ ] 3.3 Stack tab (renamed) with the three views, kind labels and the detection note; Practices and Overview adoption with the new columns; Overview tile hints; strings.

## 4. Verification

- [ ] 4.1 Extend `tests/analysis-dashboard-electron.cjs` (stack grouping, row click, Why text, suggestion and marking); `npm test`, typecheck, build; keyboard pass over rows and tabs; `docs/usage.md`; `openspec validate ui-dashboard-refinements --strict`; rebuild the installed CLI before a manual look.
