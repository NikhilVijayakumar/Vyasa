# Design

## Context

`health.ts` holds the rules (a verdict per rule), `aggregate.ts` the groupings, `tabs.tsx` the tabs and `drill.tsx` the drill-down. Rows come from `analysis.repos`; technology categories and the stack flag from `technology.list`. See proposal.md.

## Goals / Non-Goals

**Goals:** a person can tell what every figure means and why each repository is listed; the stack is what they would name.

**Non-Goals:** detection (backend change), workspace rules, new backend commands.

## Decisions

- **Evidence per verdict**: `Rule.evaluate` keeps returning a verdict; a second function `Rule.why(row, ctx)` returns the sentence for fail and unknown ("last git activity 214 days ago", "no tests folder or test files found", "git activity not read yet: scan"). `summarize` stores `why` lazily per (rule, repository); the drill list shows a Why column when opened from a rule, and the failing titles otherwise.
- **Whole-row click**: the Health table row is the click target (`role="button"`, Enter/Space), with a separate small control on the unknown count so both stay reachable by keyboard.
- **Activity decision**: rule `unmarked` becomes info, titled "Active or inactive not decided"; `score` already ignores info. `suggest(row, now)` (pure, in `health.ts`) returns `{mark, reason} | null` (30 and 180 day limits). The Activity tab shows the list with Mark active / Mark inactive and Apply suggestions, calling the existing `vyasa:activity` command per repository, then reloading rows. Alternative (a new bulk backend action) rejected: marks are tiny local writes and the existing command already validates.
- **Stack grouping**: `stackKeys(row, techs, categories)` returns the stack technologies of the row (category `stack` true), else its `primary_language` as a language group, else `none detected`; `libraryKeys` the non-stack ones; languages as before. Kind labels come from the catalogue: framework, engine (category game-engine), library, language. Technology metadata is loaded once from `technology.list` by the shell and passed in the context.
- **UI repository** = any detected technology whose category is ui-framework, desktop-framework or mobile-framework (client side, so the rule can change without a migration). Mockup and e2e rules apply accordingly.
- **Explanations**: a help paragraph under the Stack and Health tabs and a hint on each Overview tile, from strings.

## Risks / Trade-offs

- [A suggestion marks the wrong repositories] → suggestions are never applied silently; "Apply suggestions" shows the count first and only marks repositories with a suggestion.
- [Older backend lacks stack flags] → the stack view falls back to languages and says so.

## Migration Plan

UI only. Needs the rebuilt backend for the new facts.

## Open Questions

- The 30 and 180 day suggestion limits are fixed here; per-workspace limits arrive with workspace rules.
