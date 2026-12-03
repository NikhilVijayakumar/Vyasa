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
- [x] 2.5 Human CLI re-pointed at the actions: every query, `workspace add/set-name` and `project set-activity` call `operations.py`; existing CLI tests unchanged and green (1145 passed). Decision: `vyasa scan` and `scan --project --json` keep their own text/JSON presentation and share the scanner use cases (`scan_workspace`, `scan_project`) with the job rather than being rewritten onto `run_scan`, which returns summaries not the objects the text output needs.
- [x] 2.6 `adhara verify --strict --baseline CLI/adhara-baseline.json` passes (5 acknowledged entries, each with a reason; the analyzer cannot follow the factory-built Application). The framework `CLIContractTests` run in `tests/test_adhara_contract.py` (7 passed). Not added to `scripts/verify_workflows.py`, which runs without the backend venv; the command is documented in AGENTS.md. Also fixed a BOM that made the analyzer fail on `tests/test_local_activity_cli.py`.

## Verification and closeout

- [x] 3.1 Full pytest run (1145 passed, 11 skipped; `test_mcp_server.py` and `test_standalone_install.py` excluded, see be-remove-mcp and be-cli-build-and-install); `openspec validate be-adhara-cli-runtime --strict` valid.
- [ ] 3.2 Done: `docs/cli-queries.md` has the protocol server section. Open: the requirement-package update (`docs/requirements`, deferred to `be-remove-mcp`, which reshapes the `mcp-server` package), `docs/usage.md` (its MCP section goes with `be-remove-mcp`), and neat-freak before archiving.
