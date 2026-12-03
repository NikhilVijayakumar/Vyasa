# Tasks: be-workspace-rules

## Prerequisite

- [x] 0.1 Migration `0019_workspace_rules.sql` (`rule_approvals`, `rule_plans`, `rule_runs`, `rule_results`); migration-chain test.

## Vertical slices

- [x] 1.1 Rule domain and files: `domain/rules.py` (shape, limits, validation, sanitizing), `application/rules.py` (OKF files in the data folder, atomic write, hash, approval, runs, results); actions `rule.list|get|save|delete`, CLI `vyasa rule list|get|save|delete`; tests for valid and invalid rules and out-of-root workspaces.
- [x] 1.2 Approval by hash: `rule.approve`, status derived from the hash, edit withdraws approval; tests for approve, edit, stale hash.
- [x] 1.3 Plan and runs: `rule.run.plan|start|next|cancel|list`, one running run per root, plan single use, `RULE_NOT_APPROVED`; tests for counts, skipped fresh, one at a time, cancel.
- [x] 1.4 Hand-back: `vyasa rule task|submit`, result contract validation and sanitizing, single submission, `RUN_CLOSED`; tests for valid, invalid, oversized, second submission.
- [x] 1.5 Author runs: `rule.author.start`, task text with the rule format, draft saved unapproved, existing id refused; tests.
- [x] 1.6 Results: `rule.results` (one row per approved rule and repository, `unknown` when never run, `stale`, `outdated`, `source: agent`); capability `workspace_rules`; tests through the operations and the CLI (`tests/test_workspace_rules.py`). The runtime-action wiring in `app.py` is compile-checked only: the AdharaSutra package is not installed in this environment, so no runtime-action contract test could run.

- [x] 1.7 Workspace profile: migration `0020`, `workspace.set_profile` and `vyasa workspace set-profile`, fields on `workspace.list`, capability `workspace_profile`, the context block at the start of rule and author tasks, `rule save --file -`; tests.

- [x] 1.8 Rule as a crew: `applies_to`, agents (role, goal, backstory) and tasks (title, description, agent) replace filter and steps; applicability in plans and results (`not_applicable`); the crew and, for a repository with several components, the component map with each component's technologies in the task text (`analysis.repo_components`, technologies on `components`); tests.

- [x] 1.9 Verdict `skipped`: an agent may skip a repository the rule does not apply to; offered only for rules with `applies_to`; tests.

- [x] 1.10 Skills: library per workspace (files in the data folder, instructions and up to 8 text files), `skills` on tasks, skill versions in the rule version, invalid rule for a missing skill, skills in the task text and in the authoring text, `skill.*` actions and `vyasa skill`, capability `workspace_skills`; tests including one agent doing several tasks and the sequential order.

## Verification and closeout

- [ ] 2.1 Backend suite passes (1283 passed; the 4 failures and 4 collection errors all need the missing AdharaSutra package and fail the same way without this change); real-data check on a copy of the live data done (workspace of 11 repositories: 1 rule planned 11 runs, 11 `unknown` result rows); installed CLI NOT yet rebuilt; documented in `docs/cli-queries.md`; knowledge validator clean.
- [x] 2.2 `openspec validate be-workspace-rules --strict`; security pass by inspection (prompt-injection, size caps, no repository writes); archive after merge to `develop`.
