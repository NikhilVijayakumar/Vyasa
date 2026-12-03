# Tasks: be-workspace-rules

## Prerequisite

- [ ] 0.1 Migration `0019_workspace_rules.sql` (`rule_approvals`, `rule_plans`, `rule_runs`, `rule_results`); migration-chain test.

## Vertical slices

- [ ] 1.1 Rule domain and files: `domain/rules.py` (shape, limits, validation, sanitizing), `application/rules/store.py` (OKF files in the data folder, atomic write, hash); actions `rule.list|get|save|delete`, CLI `vyasa rule list|get|save|delete`; tests for valid and invalid rules and out-of-root workspaces.
- [ ] 1.2 Approval by hash: `rule.approve`, status derived from the hash, edit withdraws approval; tests for approve, edit, stale hash.
- [ ] 1.3 Plan and runs: `rule.run.plan|start|next|cancel|list`, one running run per root, plan single use, `RULE_NOT_APPROVED`; tests for counts, skipped fresh, one at a time, cancel.
- [ ] 1.4 Hand-back: `vyasa rule task|submit`, result contract validation and sanitizing, single submission, `RUN_CLOSED`; tests for valid, invalid, oversized, second submission.
- [ ] 1.5 Author runs: `rule.author.start`, task text with the rule format, draft saved unapproved, existing id refused; tests.
- [ ] 1.6 Results: `rule.results` (one row per approved rule and repository, `unknown` when never run, `stale`, `outdated`, `source: agent`); capability `workspace_rules`; contract tests and parity with `rule.run.list`.

## Verification and closeout

- [ ] 2.1 Backend suite passes; real-data check on a copy of the live data (plan counts for a workspace); installed CLI rebuilt; documented in `docs/cli-queries.md`; knowledge validator clean.
- [ ] 2.2 `openspec validate be-workspace-rules --strict`; security pass by inspection (prompt-injection, size caps, no repository writes); archive after merge to `develop`.
