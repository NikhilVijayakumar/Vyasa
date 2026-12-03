## Context

`UI/src/renderer/desktop.tsx` is one 320-line component with a single list/detail screen reused for three menu entries.

## Decisions

- Split the renderer into screens under `UI/src/renderer/screens/`: `Workspaces`, `Work`, `Analysis` (sub-tabs), `Settings`, sharing a `ProjectList` and `ProjectDetail` taken from the current code (no behavior change in the details tabs).
- Navigation is a left list; Analysis expands to its three sub-entries. State: the selected workspace and project live in `desktop.tsx`, so choosing in Work survives a visit to Analysis.
- The terminal dock is mounted once at the bottom of the window (`ui-agent-terminal`) so sessions survive navigation.
- No new backend action except those already planned (`project.checkouts`). Spec-driven uses `project.search` with `marker`.
- Strings stay in `src.tsx`.

## Risks

- Large renderer change with no renderer tests today: keep the existing IPC contract untouched and verify by running the real app.
