# Change Proposal: be-workforce-portfolio

- **Change ID:** `be-workforce-portfolio` — branch `feature/be-workforce-portfolio-read-model` (roadmap phase P4)
- **Requirement package:** `docs/requirements/project-workforce/requirement.md`, FR-029, FR-032, FR-033, FR-034 and FR-035
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning`, `be-workforce-briefs`
- **Related changes:** `ui-workforce`

## Why

A scope records links to indexed projects, and the planning tables record projects, tasks and runs, but nothing yet answers the portfolio question: for one scope, which linked projects still resolve, which roles have no active employee, which workflows are still approved, how much work is in each status, and which finished tasks have no evidence. A person needs that view without the workforce becoming a second project registry, storing a snapshot that goes stale, or rescanning repositories during a query.

## What Changes

- **workforce-portfolio** (new capability): a read-only projection over one workspace's scopes, links, employees, approvals, projects, tasks and runs.
- **Scope coverage** (FR-029): resolve each scope's linked project ids against the index; report linked, resolved and missing counts, and keep a link that no longer resolves visible.
- **Role and employee coverage** (FR-033): count active and retired employees and mark each role covered or uncovered by active employees.
- **Workflow readiness** (FR-032): report workflow totals and whether each workflow's current version is still approved.
- **Task progress and missing evidence** (FR-034): count tasks by status and list finished tasks whose runs carry no evidence.
- **Honest freshness** (freshness concept): report index freshness and each linked project's index state; never rescan, refresh or claim a per-project freshness the index cannot establish.
- **Read-only and local** (FR-029): write nothing, read no repository file, start no agent, and return no absolute path.

Excluded: any new table or migration, project-fact writes, index refresh or scans, task or run changes, the UI, synchronization, and any Chakra dependency.

## Knowledge References

- `knowledge/concepts/local-workforce.md` — scope links, employees, workflows, projects, tasks and runs; the portfolio view
- `knowledge/decisions/workforce-portfolio-is-a-read-only-projection.md` — computed at read time, no snapshot, no project-fact ownership
- `knowledge/concepts/field-ownership.md` — the index owns project facts; the portfolio only derives counts
- `knowledge/concepts/freshness-and-staleness.md` — index freshness is reported as it is; a query never refreshes
- `knowledge/concepts/explicit-operations.md` — a query reads; scanning and writing are separate explicit actions
- `knowledge/concepts/local-first.md` — no network, login or cloud service
- `knowledge/decisions/workforce-planning-blocks-on-missing-employees.md` — an uncovered role is a visible gap, never an automatic assignment

## Risks

- The portfolio could be mistaken for a project source of truth: every response marks values as derived, reports index freshness, and never writes a project fact.
- A missing link could be hidden: unresolved links are returned with a reason instead of being dropped.
- A stale index could look current: the response carries the index freshness value and never refreshes it.
- A large scope could produce an unbounded response: the scope list is limited, task progress is aggregate, and the missing-evidence list is capped with an explicit truncation flag.
- An approval could look current after an edit: workflow status is computed from the current version hash, not from the stored approval alone.
- A finished task could claim success without evidence: done and blocked tasks without an evidence-bearing run are listed rather than counted as complete.

## Open Questions

None blocking.
