# Tasks: be-agent-usage-index

Knowledge: `knowledge/concepts/agent-token-usage.md`. Each slice is test-first (pytest), with fixture logs.

## Prerequisite

- [ ] 0.1 Migration `0014_agent_usage.sql` (`usage_facts`, `usage_sources`, indexes); migration-chain test updated.

## Vertical slices

- [ ] 1.1 Claude reader and `usage.refresh` for it: normalization, duplicate message ids, synthetic/zero skipped, malformed lines counted, unchanged source skipped.
- [ ] 1.2 Codex reader: cumulative-total deltas, cached input split, folder and model from session metadata.
- [ ] 1.3 OpenCode reader: read-only database, per-message tokens, reasoning folded into output, recorded cost.
- [ ] 1.4 Attribution to projects by nearest checkout folder, unmapped bucket, recomputed on refresh.
- [ ] 1.5 `usage.query`: five groupings, date range, agent/workspace/project filters, project-search filters, ordering and pagination, validation errors.
- [ ] 1.6 Cost: `data/pricing.json`, recorded cost wins, unknown model gives null cost and unpriced tokens.
- [ ] 1.7 `usage.summary`, capability `agent_usage`, runtime actions and CLI commands; env overrides for log locations.

## Verification and closeout

- [ ] 2.1 Backend suite passes; contract tests for the three actions; run `adhara verify --strict` if available.
- [ ] 2.2 Document the actions in `docs/cli-queries.md`; update data-ownership note (usage is machine-local).
- [ ] 2.3 `openspec validate be-agent-usage-index --strict`; security pass (`code-review-security`, `secrets-scan`); neat-freak closeout; archive.
