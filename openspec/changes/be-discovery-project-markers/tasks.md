# Tasks: be-discovery-project-markers

## Vertical slices

- [ ] 1.1 New file markers and `.sln` suffix in discovery; tests: each marker makes a project without Git and records itself, case-insensitive, existing tests unchanged.
- [ ] 1.2 Unity layout detection (`Assets` + `ProjectSettings` + `ProjectVersion.txt`); tests for the complete layout, folders alone, and a Godot project; boundary test (nested manifest is not a second project).
- [ ] 1.3 End to end: scan a temporary workspace holding Godot, Unity and Unreal projects without Git; they are indexed and their stack is detected (`godot`, `unity`, `unreal`).

## Verification and closeout

- [ ] 2.1 Backend suite passes; real-data check with discovery on `D:\UnrealProjects` (counts only); rebuild the installed CLI; note the new markers in `docs/cli-queries.md`.
- [ ] 2.2 `openspec validate be-discovery-project-markers --strict`; archive after merge to `develop`.
