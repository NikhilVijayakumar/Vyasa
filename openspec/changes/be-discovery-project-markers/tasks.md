# Tasks: be-discovery-project-markers

## Vertical slices

- [x] 1.1 New file markers and `.sln` suffix in discovery; tests: each marker makes a project without Git and records itself, case-insensitive, existing tests unchanged.
- [x] 1.2 Unity layout detection (`Assets` + `ProjectSettings` + `ProjectVersion.txt`); tests for the complete layout, folders alone, and a Godot project; boundary test (nested manifest is not a second project).
- [x] 1.3 End to end: scan a temporary workspace holding Godot, Unity and Unreal projects without Git; they are indexed and their stack is detected (`godot`, `unity`, `unreal`).

## Verification and closeout

- [x] 2.1 Backend suite passes (1326 passed; the one pre-existing failure deselected). Real-data check on a copy of the live data with D:\UnrealProjects as a second root: 7 projects indexed, all with `unreal` detected, none with Git. Installed CLI rebuilt; markers documented in `docs/cli-queries.md`.
- [x] 2.2 `openspec validate be-discovery-project-markers --strict`; archive after merge to `develop`.
