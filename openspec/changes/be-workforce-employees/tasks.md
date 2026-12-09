# Implementation Tasks: be-workforce-employees

- **OpenSpec Change ID:** `be-workforce-employees`
- **Status:** Not Started
- **Related artifacts:** `proposal.md`, `specs/workforce-employees/spec.md`, `design.md`, `api-contract.md`, `adr.md`
- **Depends on:** `be-workforce-definitions`

## Task Planning Rules

- One vertical slice at a time, with tests and evidence.
- Follow Red-Green-Refactor.
- Keep the field allow-list closed; never ignore an unknown or credential field.
- No planning, tasks, runs, briefs, UI, authentication, or repository writes.

---

## 1. Preparation and Baseline

- [ ] 1.1 Review the proposal, specification, contract, design and ADR checkpoint.
- [ ] 1.2 Confirm `be-workforce-definitions` is implemented and the `employee` kind is available in `workforce_identifiers`.
- [ ] 1.3 Inspect `domain/workforce.py`, `application/workforce_files.py`, `application/skills.py`, `operations.py` and `__main__.py`.
- [ ] 1.4 Record the baseline test result, noting any pre-existing failure (for example a missing AdharaSutra runtime).

## 2. Implementation Slices

### 2.1 Employee domain and credentials refusal

**Traceability:** FR-033 · Knowledge: `knowledge/concepts/local-workforce.md`, `knowledge/decisions/local-workforce-phase.md`

- [ ] 2.1.1 Add failing tests for a valid employee, each missing required field, and an unknown field.
- [ ] 2.1.2 Add failing tests for `password`, `email`, `token` and `sign_in` fields.
- [ ] 2.1.3 Implement `domain/workforce_employee.py`: field allow-list, limits, sanitizing, `validate_employee`.
- [ ] 2.1.4 Verify every credential and unknown field is refused and nothing is written.

### 2.2 Employee file storage and identifiers

**Traceability:** FR-033, Q7 · Knowledge: `knowledge/decisions/workforce-identifiers-stable.md`

- [ ] 2.2.1 Add failing tests for create, round-trip, unknown scope/team/role, cross-scope refs, rename stability and no reuse after retirement.
- [ ] 2.2.2 Implement employee file read/write using `workforce_files` and the identifier service with `kind='employee'`.
- [ ] 2.2.3 Implement `workforce.employee.save|get|list` and `vyasa workforce employee ...`.
- [ ] 2.2.4 Verify the id is immutable and a renamed employee keeps its id.

### 2.3 Reporting line

**Traceability:** FR-033 · Knowledge: `knowledge/concepts/local-workforce.md`

- [ ] 2.3.1 Add failing tests for a valid manager, self-report, two-node cycle, longer cycle, cross-scope manager and retired manager.
- [ ] 2.3.2 Implement manager lookup and a depth-first cycle check in the scope.
- [ ] 2.3.3 Verify the graph is checked on save and read, and a malformed hand-edit is reported.

### 2.4 Skills and knowledge references

**Traceability:** FR-033 · Knowledge: `knowledge/concepts/workspace-rules.md`

- [ ] 2.4.1 Add failing tests for an unknown skill, an absolute path, a `..` escape, a symlink escape and a missing path.
- [ ] 2.4.2 Implement skill existence through `application/skills.py` and relative-path validation with resolved-root checking.
- [ ] 2.4.3 Implement `missing_knowledge[]` on read without reading path content.
- [ ] 2.4.4 Verify a valid path that later disappears is reported, not removed.

### 2.5 Retirement

**Traceability:** FR-033 · Knowledge: `knowledge/decisions/workforce-identifiers-stable.md`

- [ ] 2.5.1 Add failing tests for retire, retire twice, retired manager refused, record still readable, id retired and not reused.
- [ ] 2.5.2 Implement `workforce.employee.retire` and CLI; set status, time and identifier state.
- [ ] 2.5.3 Verify no file or identifier row is deleted and existing references still resolve.

## 3. Integration and Cross-Cutting Work

- [ ] 3.1 Register capability `workforce_employees: 1` and every `workforce.employee.*` action.
- [ ] 3.2 Add `--file -` standard-input support and the `vyasa workforce employee ...` subcommands.
- [ ] 3.3 Verify definitions, workspace-rules and skills suites still pass unchanged.
- [ ] 3.4 Verify no operation writes outside the data folder and no query writes anything.

## 4. Final Verification

- [ ] 4.1 Run `venv/bin/python -m pytest tests/test_workforce_employees.py tests/test_workforce_definitions.py`.
- [ ] 4.2 Run the full backend suite and record failures, skips and unverified checks honestly.
- [ ] 4.3 Verify each FR-033 scenario and map it to evidence.
- [ ] 4.4 Run `openspec validate be-workforce-employees --strict`.
- [ ] 4.5 Review the diff for scope creep and the trust boundary (no credentials, no escaping paths, no knowledge read, no repository writes).
- [ ] 4.6 Record the verification commands and outcomes.

## 5. Documentation and Handover

- [ ] 5.1 Update `docs/cli-queries.md` with the employee commands, lifecycle and knowledge-path rules.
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
| Unit tests | `venv/bin/python -m pytest tests/test_workforce_employees.py` | Not Run | |
| Integration / persistence tests | file, cycle and path-escape tests | Not Run | |
| Contract tests | each `workforce.employee.*` action | Not Run | |
| Regression | definitions, workspace-rules and skills suites | Not Run | |
| Full backend suite | `venv/bin/python -m pytest` | Not Run | |
| Specification coverage | FR-033 mapped to tests | Not Verified | |
| OpenSpec validation | `openspec validate be-workforce-employees --strict` | Not Run | |

## Completion Summary

- **Implementation status:** Not Started
- **Requirements verified:** None yet
- **Outstanding failures or risks:** None recorded
- **Known deviations:** None
- **Pull request:** Not opened
- **Archive status:** Not Archived
