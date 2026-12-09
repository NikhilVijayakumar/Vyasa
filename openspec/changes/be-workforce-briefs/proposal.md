# Change Proposal: be-workforce-briefs

- **Change ID:** `be-workforce-briefs` — branch `feature/be-workforce-briefs-briefs` (roadmap phase P4)
- **Requirement package:** `docs/requirements/project-workforce/requirement.md`, FR-035
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning`
- **Related changes:** `be-workforce-portfolio`, `ui-workforce`

## Why

A task record names its employee and dependencies but does not yet give the employee an actionable brief or keep a work record. A person needs a bounded brief assembled from the employee, task template, skills, knowledge files, OpenSpec context and earlier outputs, together with a record of each run's outcome, evidence, time and tokens. Agent output must be stored as untrusted data, and the first release must not write into a repository.

## What Changes

- **workforce-briefs** (new capability): assemble a bounded, reproducible brief for an existing task and report every source that was shortened or dropped.
- **Brief sources** (FR-035): employee, task template, task and employee skills, employee knowledge files, a named existing OpenSpec change, and the latest submitted output of each earlier task.
- **Explicit runs** (FR-035): start a run for a task, record its harness and the brief hash, and set the task in progress without launching an agent.
- **Work records** (FR-035): submit an outcome, bounded output, evidence, elapsed time and token count; keep unknown values null rather than zero; update the task status transactionally.
- **Untrusted output** (FR-035): store output as agent-made and untrusted, label earlier output as data in the brief, and never execute it.
- **Local only** (FR-035): read quotas and context as text, write only the local index, and change no file in a repository or checkout.

Excluded: launching an agent headless, code or documentation writes, deployment execution, portfolio reads, the UI, synchronization, and any Chakra dependency.

## Knowledge References

- `knowledge/concepts/local-workforce.md` — employee, task, brief, run and work record
- `knowledge/decisions/workforce-briefs-are-bounded.md` — fixed source order, caps, and reported cuts
- `knowledge/decisions/workforce-reads-openspec-context-only.md` — read an existing change, never edit it
- `knowledge/concepts/workspace-rules.md` — existing task text, skill, run and untrusted-result pattern
- `knowledge/decisions/agent-results-are-untrusted-and-handed-back-by-cli.md` — bounded, agent-labelled output
- `knowledge/concepts/untrusted-content.md` — repository and agent text are data, never instructions
- `knowledge/concepts/explicit-operations.md` — briefing, starting and submitting are separate actions
- `knowledge/concepts/field-ownership.md` — the workforce owns its local work records, never project facts
- `knowledge/concepts/local-first.md` — no network, login, or cloud service
- `knowledge/concepts/agent-token-usage.md` — token data is approximate and absent means unknown

## Risks

- A brief could overflow a context budget: assembly uses fixed source order, per-source caps and a total cap, and reports every cut.
- Repository text could be mistaken for instructions: knowledge and earlier output are labelled as untrusted data and never executed.
- A path could escape the workspace: every knowledge path is re-resolved against the allowed roots at read time and skipped if unsafe.
- An OpenSpec file could be changed: the change is located under `openspec/changes/<id>` and is opened read-only; no write operation exists.
- A run could be abandoned: a task has at most one running run, and cancelling it returns the task to `pending`.
- Unknown time or tokens could look like zero: both are nullable, and the work record returns `null` when the harness did not report them.
- A task could run before its dependencies: starting a run refuses while a dependency is not `done`; the brief still reports the missing output instead of inventing one.

## Open Questions

None blocking.
