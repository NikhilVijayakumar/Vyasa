# Implementation Tasks: be-workforce-portfolio

- **OpenSpec Change ID:** `be-workforce-portfolio`
- **Status:** Not Started
- **Related artifacts:** `proposal.md`, `specs/workforce-portfolio/spec.md`, `design.md`, `api-contract.md`, `adr.md`
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning`, `be-workforce-briefs`

## Task Planning Rules

- One vertical slice at a time, with tests and evidence.
- Follow Red-Green-Refactor.
- Both operations are read-only; a query writes nothing and starts no scan or agent.
- Never store a portfolio snapshot or write a project fact.
- Report gaps and index freshness honestly; never invent per-project freshness.
- Missing evidence means a `done` or `blocked` task with no evidence-bearing submitted run.
- No new table and no migration.

---

## 1. Preparation and Baseline

- [ ] 1.1 Review the proposal, specification, contract, design and ADR checkpoint.
- [ ] 1.2 Confirm `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning` and `be-workforce-briefs` are implemented.
- [ ] 1.3 Inspect the workforce definition, employee, planning, brief and index readers, the actions registry and the CLI.
- [ ] 1.4 Record the baseline test result, noting any pre-existing failure.

## 2. Implementation Slices

### 2.1 Domain aggregation and limits

**Traceability:** FR-029, FR-034 · Knowledge: `knowledge/decisions/workforce-portfolio-is-a-read-only-projection.md`

- [ ] 2.1.1 Add failing unit tests for employee status counts, role coverage, workflow approval counts, task status sums, limit validation and truncation flags.
- [ ] 2.1.2 Implement `domain/workforce_portfolio.py`: validate the limit, partition roles by active coverage, sum task statuses, and build the summary and detail structures from loaded values.
- [ ] 2.1.3 Verify count invariants: linked = resolved + missing, roles = covered + uncovered, workflows = approved + unapproved, tasks = sum of statuses.

### 2.2 Portfolio list

**Traceability:** FR-029 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.2.1 Add failing contract tests for an empty workspace, one scope, several scopes, the limit, truncation and an unknown root.
- [ ] 2.2.2 Implement `workforce.portfolio.list`: load scopes, compose summaries from definitions, employees, approvals, planning counts and run evidence, and read index freshness once.
- [ ] 2.2.3 Add the `vyasa workforce portfolio list` subcommand and register the `workforce_portfolio` capability.
- [ ] 2.2.4 Verify the list is read-only and returns `total`, `truncated` and `index_freshness`.

### 2.3 Portfolio detail: links and projects

**Traceability:** FR-029 · Knowledge: `knowledge/concepts/field-ownership.md`, `knowledge/concepts/freshness-and-staleness.md`

- [ ] 2.3.1 Add failing integration tests for a resolved project, a project with state `missing`, an unindexed link, mixed links and an unchanged project row.
- [ ] 2.3.2 Implement `workforce.portfolio.get` link resolution: partition `project_ids` into resolved projects and missing projects, and report state and identity status from the index.
- [ ] 2.3.3 Verify `project_links` counts and that reading the project afterwards is unchanged.

### 2.4 Portfolio detail: employee, role and workflow coverage

**Traceability:** FR-032, FR-033 · Knowledge: `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md`

- [ ] 2.4.1 Add failing tests for a covered role, a role with only a retired employee, an uncovered role, an approved workflow and an edited workflow.
- [ ] 2.4.2 Implement employee and role coverage and workflow approval readiness using the existing current-hash computation; name unapproved workflow ids.
- [ ] 2.4.3 Verify no employee, role or workflow is changed.

### 2.5 Portfolio detail: task progress and missing evidence

**Traceability:** FR-034, FR-035 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.5.1 Add failing integration tests for task status counts, a done task with empty evidence, a done task with evidence, a blocked task with no submitted run, a pending task, several runs per task, the 100-entry cap and truncation.
- [ ] 2.5.2 Implement grouped task counts and the missing-evidence query over submitted runs with non-empty evidence, with reasons `no_submitted_run` and `no_evidence`.
- [ ] 2.5.3 Verify pending and in-progress tasks are excluded and `missing_evidence_count` stays the full count.

## 3. Integration and Cross-Cutting Work

- [ ] 3.1 Register `workforce.portfolio.list` and `workforce.portfolio.get` and the `workforce_portfolio` capability.
- [ ] 3.2 Add the `vyasa workforce portfolio list|get` subcommands and help text.
- [ ] 3.3 Verify definitions, employees, planning, briefs and workspace-rules suites still pass unchanged.
- [ ] 3.4 Verify no operation writes, scans, refreshes, reads a repository file, starts an agent or contacts a network.
- [ ] 3.5 Add the read-only snapshot test: index rows and the data folder are unchanged after both operations.

## 4. Final Verification

- [ ] 4.1 Run `venv/bin/python -m pytest tests/test_workforce_portfolio.py tests/test_workforce_briefs.py tests/test_workforce_planning.py tests/test_workforce_employees.py tests/test_workforce_definitions.py`.
- [ ] 4.2 Run the full backend suite and record failures, skips and unverified checks honestly.
- [ ] 4.3 Verify each portfolio scenario and map it to evidence.
- [ ] 4.4 Run `openspec validate be-workforce-portfolio --strict`.
- [ ] 4.5 Run `python3 scripts/verify_knowledge.py` and `python3 scripts/verify_requirements.py`.
- [ ] 4.6 Review the diff for scope creep, stored snapshots, project writes, hidden scans, path leaks and invented freshness.
- [ ] 4.7 Record the verification commands and outcomes.

## 5. Documentation and Handover

- [ ] 5.1 Update `docs/cli-queries.md` with the portfolio commands, fields, limits, missing-evidence rule and read-only boundary.
- [ ] 5.2 Capture a durable lesson in `knowledge/` if implementation reveals one; run `python3 scripts/verify_knowledge.py`.
- [ ] 5.3 Prepare the change summary with requirement, test and verification links.

## 6. Review, Merge, and Archive

- [ ] 6.1 Review the diff and confirm every in-scope requirement is addressed.
- [ ] 6.2 Confirm the review and verification gates are satisfied.
- [ ] 6.3 Prepare a pull request with the change ID and traceability.
- [ ] 6.4 Merge into `develop` only after review and verification.
- [ ] 6.5 Archive the change and preserve the traceability.

---

## Verification Record

| Check | Command or Evidence | Result | Notes |
|---|---|---|---|
| Unit tests | `venv/bin/python -m pytest tests/test_workforce_portfolio.py` | Not Run | |
| Integration / persistence tests | link resolution, coverage, counts, missing evidence | Not Run | |
| Contract tests | `workforce.portfolio.list` and `workforce.portfolio.get` | Not Run | |
| Security tests | no path leak, no repository read, no scan, read-only connection | Not Run | |
| Read-only snapshot | index and data folder unchanged after both operations | Not Run | |
| Regression | definitions, employees, planning, briefs and rules suites | Not Run | |
| Full backend suite | `venv/bin/python -m pytest` | Not Run | |
| Specification coverage | FR-029, FR-032–FR-035 mapped to tests | Not Verified | |
| OpenSpec validation | `openspec validate be-workforce-portfolio --strict` | Not Run | |
| Knowledge validation | `python3 scripts/verify_knowledge.py` | Not Run | |

## Completion Summary

- **Implementation status:** Not Started
- **Requirements verified:** None yet
- **Outstanding failures or risks:** None recorded
- **Known deviations:** None
- **Pull request:** Not opened
- **Archive status:** Not Archived
