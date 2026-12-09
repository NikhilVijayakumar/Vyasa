# Interface and Data Contract: be-workforce-definitions

- **OpenSpec Change ID:** `be-workforce-definitions`
- **Proposing team:** be (backend)
- **Related proposal:** `proposal.md`
- **Related specifications:** `specs/workforce-definitions/spec.md`
- **Related design:** `design.md`

## 1. Purpose

Fix the operations, files, identifiers, approvals and errors for defining a workspace's workforce: scopes, teams with stages, role templates, task templates and workflows. All operations are local and explicit; none plans, starts, runs, writes a repository, or starts an agent.

## 2. Scope

Included: scope, team, role template, task template and workflow save/get/list/delete; workflow approval; explicit scope copy from another workspace; reuse of the existing skill library; identifier allocation; approval state.

Excluded: employee records, project planning, tasks, runs, briefs, portfolio read models, UI, code or documentation writes, deployments, Chakra import or export.

## 3. Interface Surface

Every action takes a configured workspace `root` and returns the usual result envelope. Capability `workforce_definitions: 1`.

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.scope.list` | `vyasa workforce scope list --root R` | `root` | `scopes[]`: `id, name, objective, technologies[], team_ids[], project_ids[], status` | `INVALID_INPUT` |
| `workforce.scope.get` | `vyasa workforce scope get --root R --id I` | `root, id` | the scope with `teams[]` (each with ordered stages), `roles[]`, `tasks[]`, `workflows[]` (summary), `missing_projects[]`, `invalid[]` | `INVALID_INPUT` |
| `workforce.scope.save` | `vyasa workforce scope save --root R --file F` | `root`, `scope{id?, slug, name, objective, technologies[], project_ids[]?}` | `{id, status}` | `INVALID_INPUT` |
| `workforce.scope.delete` | `vyasa workforce scope delete --root R --id I` | `root, id` | `{id}` | `INVALID_INPUT` |
| `workforce.scope.copy` | `vyasa workforce scope copy --from-root A --to-root B --id I` | `from_root, to_root, scope_id` | `{scope_id, copied:{teams, roles, tasks, workflows}}` | `INVALID_INPUT` |
| `workforce.team.save` | `vyasa workforce team save --root R --file F` | `root`, `team{id?, scope_id, slug, name, stages[{name, position, output}]}` | `{id, scope_id}` | `INVALID_INPUT` |
| `workforce.team.delete` | `vyasa workforce team delete --root R --id I` | `root, id` | `{id}` | `INVALID_INPUT` (also: team is referenced by a task template) |
| `workforce.role.save` | `vyasa workforce role save --root R --file F` | `root`, `role{id?, scope_id, slug, name, level, goal, responsibility, reports_to_level, skills[]}` | `{id, scope_id, hash}` | `INVALID_INPUT` |
| `workforce.role.delete` | `vyasa workforce role delete --root R --id I` | `root, id` | `{id}` | `INVALID_INPUT` (also: role is referenced by a task template) |
| `workforce.task.save` | `vyasa workforce task save --root R --file F` | `root`, `task{id?, scope_id, slug, role_id, objective, input, output_schema, acceptance_criteria[], stage_ref, kind, skills[]}` | `{id, scope_id, hash}` | `INVALID_INPUT` |
| `workforce.task.delete` | `vyasa workforce task delete --root R --id I` | `root, id` | `{id}` | `INVALID_INPUT` (also: task template is used by a workflow) |
| `workforce.workflow.list` | `vyasa workforce workflow list --root R [--scope I]` | `root, scope_id?` | `workflows[]`: `id, scope_id, name, kind, step_count, hash, status, approved_at` | `INVALID_INPUT` |
| `workforce.workflow.get` | `vyasa workforce workflow get --root R --id I` | `root, id` | the workflow with ordered `steps[{key, task_id, depends_on[]}]`, `hash`, `status`, `invalid[]` | `INVALID_INPUT` |
| `workforce.workflow.save` | `vyasa workforce workflow save --root R --file F` | `root`, `workflow{id?, scope_id, slug, name, kind, steps[]}` | `{id, scope_id, hash, status}` | `INVALID_INPUT` |
| `workforce.workflow.delete` | `vyasa workforce workflow delete --root R --id I` | `root, id` | `{id}` | `INVALID_INPUT` |
| `workforce.workflow.approve` | `vyasa workforce workflow approve --root R --id I --hash H` | `root, id, hash` | `{id, hash, approved_at}` | `INVALID_INPUT` |

`* save --file -` reads JSON from standard input (256 KiB at most), matching `rule save --file -`. A delete of a scope deletes its folder and retires the identifiers of the scope and every record inside it; no identifier is reused. A delete of a referenced definition is refused and names the referencing records. `skill.list|get|save|delete` stays unchanged and provides the shared skills that role and task templates reference.

## 4. Error Model

| Condition | Error code | Response shape | Safe to show |
|---|---|---|---|
| Missing or invalid field, unknown workspace root, unknown id, cross-scope reference, duplicate stage position, later or missing dependency, repeated step key, empty workflow, existing copy id, unknown skill, referenced record in use, stale approval hash | `INVALID_INPUT` | message naming the field, id, or referencing records; no file written | Yes |
| Disk read or write failure, corrupt file that cannot be parsed | `INTERNAL_ERROR` (write) or an `invalid[]` entry with the id and a reason (read) | no partial file; valid siblings still returned | Yes, without a path |
| Query only | read-only | no state change | Yes |

No error carries an absolute path, repository content, or a credential.

## 5. Trust Boundary

- **Trusted configuration:** the workspace root and the owner-written definition files under `<data>/workforce/<workspace-key>/`.
- **Untrusted data:** repository text, project facts, and any definition content that was hand-edited or copied from another workspace until it is read and validated. Files are parsed as data, never executed. Skills are text; Vyasa never runs a skill script.
- **Ownership:** the workforce owns its definition text, identifiers and approvals. It reads project ids from the index only to check a link; it never writes a project fact or a repository file.
- **Local only:** all files and tables are machine-local, never synchronized, and never sent to Chakra or any network service.
- **Out-of-root:** any root not configured fails with `INVALID_INPUT` before a read or write.

## 6. Data Model

### Files

Root: `<data>/workforce/<workspace-key>/`, where `workspace-key` is the first 12 hex characters of SHA-256 of the normalized root, as for rules and skills.

| File | Type | Fields |
|---|---|---|
| `<scope-id>/scope.md` | `Scope` | `id, name, objective, technologies[], team_ids[], project_ids[]` |
| `<scope-id>/teams/<team-id>.md` | `Team` | `id, scope_id, name, stages[{name, position, output}]` |
| `<scope-id>/roles/<role-id>.md` | `Role` | `id, scope_id, name, level, goal, responsibility, reports_to_level, skills[]` |
| `<scope-id>/tasks/<task-id>.md` | `TaskTemplate` | `id, scope_id, role_id, objective, input, output_schema, acceptance_criteria[], stage_ref{team_id, position}, kind, skills[]` |
| `<scope-id>/workflows/<workflow-id>.md` | `Workflow` | `id, scope_id, name, kind, steps[{key, task_id, depends_on[]}]` |

Front matter uses one `key: <JSON value>` line per field, parsed with `json.loads`, as in rules and skills. No YAML dependency and nothing is evaluated. Writes are atomic (temp file then `os.replace`). A definition's `hash` is the SHA-256 of its file bytes.

### SQLite (migration `0021_workforce_definitions.sql`)

| Table | Fields |
|---|---|
| `workforce_identifiers` | `root TEXT NOT NULL, scope_id TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL CHECK (kind IN ('scope','team','role','task','workflow','employee')), slug TEXT NOT NULL, sequence INTEGER NOT NULL, identifier TEXT NOT NULL, state TEXT NOT NULL CHECK (state IN ('active','retired')), created_at TEXT NOT NULL, PRIMARY KEY (root, identifier), UNIQUE (root, scope_id, kind, slug, sequence)` |
| `workforce_workflow_approvals` | `root TEXT NOT NULL, scope_id TEXT NOT NULL, workflow_id TEXT NOT NULL, version_hash TEXT NOT NULL, approved_at TEXT NOT NULL, PRIMARY KEY (root, scope_id, workflow_id)` |

### Identifier rules

- On create, the caller gives a `slug` (lowercase letters, digits, hyphens; 1 to 48 characters). The system allocates `identifier = <prefix>-<slug>-<n>` where `prefix` is the scope id for child records and absent for a scope, and `n` is the next sequence for `(root, scope_id, kind, slug)`. For a scope, `identifier = <slug>-<n>`.
- The identifier is immutable. A rename changes `name`, not `id`.
- Deleting a record sets its identifier row to `retired`; no row is reused, and the unique primary key makes reuse impossible.
- A copied scope keeps every source identifier. The copy inserts rows with the same identifiers and refuses if any exists in the destination, active or retired.

### Invariants

- One scope folder per scope id; a child file path contains its scope id.
- A referenced team, role, task template and skill must exist in the same workspace; a task template's stage must belong to a team in its scope.
- A workflow step key is unique within the workflow; a dependency names an earlier step.
- A workflow version hash is the SHA-256 over the workflow file bytes and the bytes of every referenced task template, role template and skill, in a fixed order.
- A workflow is `approved` only while its stored `version_hash` equals the current version hash.

## 7. Migrations and Backward Compatibility

Additive migration `0021_workforce_definitions.sql`; no existing table or column changes. Workspace rules and skills keep working unchanged: approval and result tables are untouched, and `skill.*` is reused rather than replaced. An older index without the migration reports the capability absent and no workforce definitions. Rollout: this backend change first, then employees, planning, briefs, portfolio, and the UI. Rollback: delete the two tables and `<data>/workforce/`; nothing else depends on them.

## 8. Traceability

| Requirement | Operation | Field or rule | Acceptance scenario |
|---|---|---|---|
| FR-029 | `workforce.scope.save/get/list/delete` | objective, technologies, project_ids; file under the workforce folder | Save and read a valid scope; Reject a missing objective |
| FR-029 | `workforce.scope.get` | `missing_projects[]`; no project write | A missing project is reported |
| FR-030 | `workforce.team.save/delete` | scope_id, stages with unique positions and output | Add a team to a scope; Refuse a cross-scope team; Stages keep their order |
| FR-031 | `workforce.role.save`, `workforce.task.save` | required role and task fields; skill ids; stage_ref; kind | Save and reuse a role template; Save and read a task template; Reject an unknown skill |
| FR-031 | existing `skill.*` | skills are text, never executed | A skill is referenced, not copied; A skill is never run |
| FR-032 | `workforce.workflow.save` | ordered steps, unique keys, earlier-only dependencies, same-scope task ids, non-empty | Define a workflow in order; Refuse a later-step dependency; Refuse an empty workflow |
| FR-032 | `workforce.workflow.approve` | version hash over workflow and referenced definitions | Approve what was seen; Editing a referenced definition withdraws approval |
| Q2 | `workforce.scope.copy` | additive all-or-nothing copy, kept ids, source unchanged | Copy a scope; Refuse an existing id |
| Q7 | identifier allocation | slug plus local sequence; retired ids never reused | Identifier is stable across a rename; A deleted identifier is not reused |
| Local/explicit | every query | no writes, no agent, no execution | Query is read-only |

## 9. Contract Review

- [x] Every affected operation is listed with request, response, and errors.
- [x] The error model states which conditions produce which error.
- [x] The trust boundary is stated per operation, including out-of-root and validation failures.
- [x] The data model states the invariants the files and index must hold.
- [x] Migration and backward compatibility are stated.
- [x] Every in-scope requirement is traced to an operation or rule.
- [x] No unresolved contract question remains.

**Status:** Draft / Ready for design
