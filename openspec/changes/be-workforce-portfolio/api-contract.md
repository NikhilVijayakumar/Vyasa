# Interface and Data Contract: be-workforce-portfolio

- **OpenSpec Change ID:** `be-workforce-portfolio`
- **Proposing team:** be (backend)
- **Related proposal:** `proposal.md`
- **Related specifications:** `specs/workforce-portfolio/spec.md`
- **Related design:** `design.md`

## 1. Purpose

Fix the operations, payloads, errors, derived fields and read boundaries for a read-only portfolio over one workspace's workforce scopes, links, employees, approvals, projects, tasks and runs. No operation stores a snapshot, writes a project fact, refreshes the index, or starts an agent.

## 2. Scope

Included: scope portfolio list and get, linked-project resolution, employee and role coverage, workflow approval readiness, task status counts, missing-evidence detection, index freshness pass-through, limits. Excluded: a new table or migration, project writes, scans or refreshes, task and run changes, brief assembly, the UI, and synchronization.

## 3. Interface Surface

Every operation takes a configured workspace `root` and returns the usual result envelope. Capability `workforce_portfolio: 1`, on top of `workforce_definitions`, `workforce_employees`, `workforce_planning` and `workforce_briefs`.

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.portfolio.list` | `vyasa workforce portfolio list --root R [--limit N]` | `root`, `limit?` (1–200, default 100) | `{scopes[], total, truncated, index_freshness}` | `INVALID_INPUT` |
| `workforce.portfolio.get` | `vyasa workforce portfolio get --root R --id I` | `root`, `scope_id` | one scope portfolio (below) | `INVALID_INPUT` |

Both operations are read-only. Neither writes a definition, index row, run or repository file, and neither reads repository content or starts a scan.

### 3.1 Portfolio list

Each `scopes[]` entry is a summary:

```json
{
  "scope_id": "electron-app-1",
  "name": "Electron application",
  "status": "active",
  "project_links": {"linked": 2, "resolved": 1, "missing": 1},
  "employees": {"active": 4, "retired": 1},
  "roles": {"total": 5, "covered": 4, "uncovered": 1},
  "workflows": {"total": 2, "approved": 1, "unapproved": 1},
  "projects": {"started": 1},
  "tasks": {"total": 8, "pending": 2, "in_progress": 1, "done": 4, "blocked": 1},
  "missing_evidence_count": 1
}
```

`total` is the number of scopes in the workspace; `scopes` holds at most `limit` of them. `truncated` is true when `total` exceeds the returned entries. `index_freshness` is the workspace index value.

### 3.2 Portfolio get

```json
{
  "scope": {
    "scope_id": "electron-app-1",
    "name": "Electron application",
    "objective": "Ship the desktop client",
    "technologies": ["electron", "typescript"],
    "status": "active"
  },
  "index_freshness": "current",
  "project_links": {"linked": 2, "resolved": 1, "missing": 1},
  "projects": [
    {
      "project_id": "8f14e45fceea167a5a36dedd4bea2543",
      "name": "vyasa-ui",
      "state": "active",
      "identity_status": "resolved"
    }
  ],
  "missing_projects": [
    {"project_id": "retired-project", "reason": "not_indexed"}
  ],
  "employees": {"active": 4, "retired": 1},
  "roles": [
    {"role_id": "electron-app-1-engineer-1", "name": "Engineer", "active_employees": 2, "covered": true}
  ],
  "uncovered_roles": [
    {"role_id": "electron-app-1-reviewer-1", "name": "Reviewer", "reason": "no_active_employee"}
  ],
  "workflows": {"total": 2, "approved": 1, "unapproved": 1, "unapproved_ids": ["electron-app-1-release-1"]},
  "projects_started": 1,
  "tasks": {"total": 8, "pending": 2, "in_progress": 1, "done": 4, "blocked": 1},
  "missing_evidence": [
    {"task_id": "9c1...c2.design", "project_id": "9c1...c2", "status": "done", "reason": "no_evidence"}
  ],
  "missing_evidence_count": 1,
  "missing_evidence_truncated": false
}
```

Definitions:

- **Resolved project:** a linked `project_id` with a row in the index. `state` is the index project state (`active`, `missing`, `inaccessible`) and `identity_status` is the index identity value (`resolved`, `provisional`, `ambiguous`). `resolved` means the row exists; a row with state `missing` is still resolved and is reported with that state.
- **Missing project:** a linked `project_id` with no index row. It appears in `missing_projects[]` with reason `not_indexed`. `project_links.linked` equals `resolved + missing`.
- **Covered role:** a role in the scope with at least one active employee. `roles` lists every role; `uncovered_roles` repeats those with none, with reason `no_active_employee`.
- **Approved workflow:** a workflow whose stored approval hash equals its current version hash. `unapproved_ids` names the workflows that are not approved.
- **Task counts:** every task in `workforce_tasks` whose project is in the scope, grouped by status. `total` equals the sum of the four statuses.
- **Missing evidence:** a task whose status is `done` or `blocked` and for which no submitted run has at least one evidence item. The reason is `no_submitted_run` when the task has no submitted run, and `no_evidence` when it has submitted runs but none carries an evidence item. Pending and in-progress tasks are never missing evidence.
- **Index freshness:** the workspace index freshness value (`current`, `stale`, `partial`, `unknown`) returned as the index states it. No per-project freshness value is invented.

The missing-evidence list is capped at 100 entries; `missing_evidence_count` is the full count and `missing_evidence_truncated` says whether the list was cut. A list summary reports the same full count as `missing_evidence_count`.

## 4. Error Model

| Condition | Error code | Response shape | Safe to show |
|---|---|---|---|
| Unknown workspace root, unknown scope, limit outside 1–200 | `INVALID_INPUT` | message naming the root, scope or limit; no partial report | Yes |
| Index read failure | `INTERNAL_ERROR` | message without a path; no state changed | Yes |

A missing linked project, an uncovered role, an unapproved workflow and a task without evidence are not errors; they are returned as gaps. No error carries an absolute path, repository content, or a credential.

## 5. Trust Boundary

- **Trusted configuration:** the workspace root and the owner-written workforce definitions, employees and approvals under the workspace's data folder.
- **Untrusted data:** hand-edited or copied definition files until validated; index project facts as read. All are parsed as data and none is executed.
- **Reads:** the workforce data folder for the workspace, its skill library where a workflow hash needs it, and the local index tables for projects, tasks and runs. No repository file is read and no checkout is inspected.
- **Ownership:** the index owns project facts, definitions own scope links and workflow text, and the planning tables own projects, tasks and runs. The portfolio owns nothing; every value is derived and returned, never stored.
- **Local only:** all inputs and outputs are machine-local and never synchronized or sent to a network service.
- **Out-of-root:** an unconfigured root fails before any read.

## 6. Data Model

No new table and no migration. The portfolio is computed from existing sources:

| Source | Fields read | Owner |
|---|---|---|
| `<data>/workforce/<workspace-key>/<scope-id>/scope.md` | `id`, `name`, `objective`, `technologies[]`, `project_ids[]`, `status` | Workforce definitions |
| `teams/`, `roles/`, `tasks/`, `workflows/` files | role ids and names; workflow ids; current workflow version hash | Workforce definitions |
| `employees/*.md` | `role_id`, `status` | Workforce employees |
| `workforce_workflow_approvals` | `version_hash` per workflow | Workforce definitions |
| `projects` | `project_id`, `display_name`, `state`, `identity_status` | Project index |
| `workforce_projects` | `project_id`, `scope_id`, `root` | Workforce planning |
| `workforce_tasks` | `task_id`, `project_id`, `status` | Workforce planning |
| `workforce_runs` | `task_id`, `state`, `evidence` | Workforce briefs |
| latest completed index run | status and finish time (freshness) | Project index |

Invariants:

- Every count and list is derived at read time; no portfolio row exists.
- `project_links.linked = resolved + missing`.
- `roles.covered + roles.uncovered = roles.total`.
- `workflows.approved + workflows.unapproved = workflows.total`.
- `tasks.total = pending + in_progress + done + blocked`.
- A missing-evidence entry is always a `done` or `blocked` task.
- `missing_evidence_count` is at least the returned list length and differs only when truncated.
- No response field contains an absolute path.

## 7. Migrations and Backward Compatibility

No migration and no schema change. The capability is available only when `0021`, `0022` and `0023` are present; otherwise it reports the capability absent. Existing definitions, employees, approvals, projects, tasks, runs, rules and skills are unchanged. Rollback removes the two read operations and the capability; no stored data is deleted because none is added.

## 8. Traceability

| Requirement | Operation | Field or rule | Acceptance scenario |
|---|---|---|---|
| FR-029 scope links | `workforce.portfolio.list/get` | `project_ids`, `projects[]`, `missing_projects[]`, counts | Linked projects are resolved; A missing link is reported, not dropped |
| FR-029 ownership | both | derived only; no project write | A project fact is not rewritten |
| FR-033 employee coverage | `workforce.portfolio.get` | active/retired counts; `roles[]`, `uncovered_roles[]` | Role coverage is reported; An uncovered role stays a visible gap |
| FR-032 approval readiness | `workforce.portfolio.get` | current hash compared to approval; `unapproved_ids[]` | An edited workflow reads as unapproved; Approved workflows are counted |
| FR-034 task progress | `workforce.portfolio.get` | task status counts | Task statuses are counted |
| FR-035 missing evidence | `workforce.portfolio.get` | evidence-bearing submitted run; reasons | A done task with no evidence is listed; A blocked task without a run is listed; A pending task is not missing evidence |
| Freshness | both | `index_freshness`; project `state` | Index freshness is passed through; A project state is reported without a freshness claim |
| Read-only and local | both | no writes, no scan, no repository read, limits | A portfolio read changes nothing; Repeated reads agree; A query does not refresh; A large portfolio is bounded; No path leaks; An unknown scope is refused |

## 9. Contract Review

- [x] Every operation is listed with request, response, and errors.
- [x] The error model states which conditions produce which error.
- [x] The trust boundary covers out-of-root, project facts and derived values.
- [x] The data model states the sources and invariants and adds no table.
- [x] Migration and backward compatibility are stated.
- [x] Every in-scope requirement is traced to an operation or rule.
- [x] No unresolved contract question remains.

**Status:** Draft / Ready for design
