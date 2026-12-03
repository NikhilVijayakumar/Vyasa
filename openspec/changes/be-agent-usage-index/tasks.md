# Tasks: be-agent-usage-index

Knowledge: `knowledge/concepts/agent-token-usage.md`. Each slice is test-first (pytest), with fixture logs.

## Prerequisite

- [x] 0.1 Migration `0014_agent_usage.sql` (`usage_facts`, `usage_sources`, indexes); migration-chain test updated.

## Vertical slices

- [x] 1.1 Claude reader and `usage.refresh` for it: normalization, duplicate message ids, synthetic/zero skipped, malformed lines counted, unchanged source skipped.
- [x] 1.2 Codex reader: cumulative-total deltas, cached input split, folder and model from session metadata.
- [x] 1.3 OpenCode reader: read-only database, per-message tokens, reasoning folded into output, recorded cost.
- [x] 1.4 Attribution to projects by nearest checkout folder, unmapped bucket, recomputed on refresh.
- [x] 1.5 `usage.query`: five groupings, date range, agent/workspace/project filters, project-search filters, ordering and pagination, validation errors.
- [x] 1.6 Cost: `data/pricing.json`, recorded cost wins, unknown model gives null cost and unpriced tokens.
- [x] 1.7 `usage.summary`, capability `agent_usage`, runtime actions and CLI commands; env overrides for log locations.

## Verification and closeout

- [x] 2.1 Backend suite passes (1225 passed, 1 pre-existing failure: `test_persistent_session_serves_hello_then_requests`, the subprocess has no `nikhi` module); contract tests for the three actions; `adhara verify --strict` not run.
- [x] 2.2 Document the actions in `docs/cli-queries.md`; update data-ownership note (usage is machine-local).
- [x] 2.3 `openspec validate be-agent-usage-index --strict`; security pass done by inspection (fixed SQL, read-only inputs, no paths in results or errors); archive after merge to develop.
