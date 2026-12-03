# Tasks: be-repo-analysis-facts

Knowledge: `knowledge/concepts/repository-analysis-facts.md`. Each slice is test-first (pytest).

## Prerequisite

- [x] 0.1 Migration `0015_repo_analysis.sql` (rebuild `checkout_markers` with `knowledge`; git columns on `language_observations`); (a child table, so no `_apply` special case is needed); migration-chain and marker-row-preservation tests.

## Vertical slices

- [x] 1.1 `knowledge` marker: rules data and version 2, detection (root `knowledge/profile.json` only), stored and returned by the existing marker queries; tests for present, no profile, nested, content not read, older observation unknown.
- [x] 1.2 Git activity reader `adapters/filesystem/git_activity.py`: reflog parsing, bounds, link, pointer and missing and malformed handling; tests per spec scenario with temporary `.git` folders.
- [x] 1.3 Store git activity with the observation (`_store_languages`) and read it back; older and failed observations are unknown; tests with a real scan of a fixture repository.
- [x] 1.4 Factor the project-filter clauses of `search_projects` into one helper; the existing search tests pass unchanged.
- [x] 1.5 `analysis.repos`: row shaping (primary checkout, three-valued markers, counts status, organization and name), filters, paging, validation, no paths; tests including filter parity with `project.search`.
- [x] 1.6 Wire `operations.analysis_repos`, the runtime action, CLI `query analysis` and capability `repo_analysis`; update the capability expectation test; runtime and CLI parity test.

## Verification and closeout

- [x] 2.1 Backend suite passes (1288 passed; 1 pre-existing failure: `test_persistent_session_serves_hello_then_requests`, the subprocess has no `nikhi` module); real-data smoke run on a copy of the live data folder (64 projects: before a scan git is unknown and `knowledge` is 0; after a 14 s scan git is observed for 62 and `knowledge` is found in 7). `adhara verify --strict` not run.
- [x] 2.2 Document the action in `docs/cli-queries.md`; note in `docs/requirements/data-ownership.md` that git activity is machine-local.
- [x] 2.3 `openspec validate be-repo-analysis-facts --strict`; security pass by inspection (no process execution, one bounded file read, links and pointer files refused, no paths returned, nothing written to repositories); archive after merge to `develop`.
