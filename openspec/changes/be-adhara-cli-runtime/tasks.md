# Tasks: be-adhara-cli-runtime

All tasks require evidence before completion. Test-first. Disposable SQLite files and temporary roots only.
Knowledge references: `knowledge/decisions/index-lifecycle-and-single-writer.md`,
`knowledge/practices/logging-and-redaction.md`, `knowledge/practices/vertical-slices.md`.

## Prerequisites

- [x] 1.1 Install `nikhi-adhara-sutra>=1.0.1` into `CLI/venv`. Evidence: pip installed 1.0.1; a persistent session answers `system.hello` (framework 1.0.1, protocol 1.0). Framework contract tests (`CLIContractTests`) are still to run (slice 2.6).
- [x] 1.2 Write the knowledge decision `cli-runtime-on-adhara-sutra` (done; `verify_knowledge.py` passes, 160 concepts). The requirement package update is still open.
- [x] 1.3 Open questions confirmed with the owner (CLI only; floor `>=1.0.1`).

## Vertical slices

- [x] 2.1 Read slice (evidence: `tests/test_adhara_runtime.py`, 9 tests; full suite 1115 passed, 4 skipped): `Application` + `backend.version`, `index.status`, `workspace.list`, `technology.list`; `vyasa serve --persistent`; handshake test; parity test with `query`.
- [x] 2.2 Project queries (evidence: 11 more tests in `tests/test_adhara_runtime.py`, 20 total, parity with the CLI for search, get, dependencies, context, report; also `project.related`; full suite 1124 passed): `project.search`, `project.get`, `project.dependencies`, `project.context`, `project.report`, `profile.guide`, `report.template`, each with a parity test.
- [x] 2.3 Writes (evidence: 4 tests, parity with the CLI for set-activity, set-name, add; rejection cases): `workspace.add`, `workspace.set_name`, `project.set_activity`.
- [x] 2.4 Scan job (evidence: 8 tests incl. a real persistent session streaming `scan.progress`, one-root and one-project scans, stop after one root keeps that root only, fail-fast submission; the single-writer lock is the existing store lock, unchanged): `scan.run` with progress events, cancellation, partial-result honesty and the single-writer lock.
- [ ] 2.5 Human CLI re-pointed at the actions; existing CLI tests unchanged and green. Done for every query, `workspace add/set-name` and `project set-activity` (all call `operations.py`). Open: `vyasa scan` and `scan --project --json` still run their own code path (text output, no cancel); decide whether to route them through `scan_job.run_scan`.
- [ ] 2.6 `adhara verify --strict` with a committed baseline; add it to `scripts/verify_workflows.py`.

## Verification and closeout

- [ ] 3.1 Full pytest run; `openspec validate be-adhara-cli-runtime --strict`.
- [ ] 3.2 Update `docs/usage.md`, `docs/cli-queries.md` and knowledge; run neat-freak before archiving.
