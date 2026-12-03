# Tasks: be-monorepo-components

## Prerequisite

- [x] 0.1 Migration `0017_monorepo_components.sql` (`checkout_components`); migration-chain and cascade tests.

## Vertical slices

- [x] 1.1 Component candidate selection (depth, excluded folders, order, cap of 20, linked folders refused) as a pure function; tests for each rule and the count of manifests not read.
- [x] 1.2 `detect_frameworks` reads component manifests for technologies only; dependencies and declared names unchanged; statuses per component; tests with a temporary Electron plus Python monorepo and a malformed component.
- [x] 1.3 Store and read `checkout_components`; `project.get` shows components and sources; older indexes read without them.
- [x] 1.4 `analysis.repos` rows carry `components`; tests for monorepo, root manifest, no manifest, older index.

## Verification and closeout

- [x] 2.1 Backend suite passes (1340 passed; the one pre-existing failure deselected). Real-data check on a copy of the live data with E:/Python and D:/UnrealProjects: 71 projects, technologies for 54 (was 36), still one row per repository; Vyasa lists the components `.` (python), `CLI` (python) and `UI` (javascript) with Electron and React detected. The first run showed components under tooling folders (`.claude`, `.opencode`, `skills`), which are now excluded. Installed CLI rebuilt; documented in `docs/cli-queries.md`.
- [x] 2.2 `openspec validate be-monorepo-components --strict`; security pass by inspection; archive after merge to `develop`.
