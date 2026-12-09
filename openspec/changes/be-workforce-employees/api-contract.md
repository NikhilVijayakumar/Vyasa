# Interface and Data Contract: be-workforce-employees

- **OpenSpec Change ID:** `be-workforce-employees`
- **Proposing team:** be (backend)
- **Related proposal:** `proposal.md`
- **Related specifications:** `specs/workforce-employees/spec.md`
- **Related design:** `design.md`

## 1. Purpose

Fix the operations, files, validation and lifecycle for local AI employee records: create from a role, edit, list, read, and retire. No operation plans work, creates tasks, runs an agent, or authenticates an employee.

## 2. Scope

Included: employee save/get/list/retire, reporting lines, skill and knowledge references, retirement. Excluded: projects, tasks, runs, briefs, assignment, the UI, and any sign-in or synchronization.

## 3. Interface Surface

Every action takes a configured workspace `root`. Capability `workforce_employees: 1` (in addition to `workforce_definitions: 1`).

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.employee.list` | `vyasa workforce employee list --root R --scope I [--status active\|retired]` | `root, scope_id, status?` | `employees[]`: `id, scope_id, team_id, role_id, name, reports_to, status` | `INVALID_INPUT` |
| `workforce.employee.get` | `vyasa workforce employee get --root R --id I` | `root, id` | the employee with `skills[]`, `knowledge_paths[]`, `reports_to`, `status`, `retired_at`, and `missing_knowledge[]` | `INVALID_INPUT` |
| `workforce.employee.save` | `vyasa workforce employee save --root R --file F` | `root`, `employee{id?, scope_id, slug, team_id, role_id, name, goal, backstory, skills[], knowledge_paths[], reports_to?}` | `{id, scope_id, status}` | `INVALID_INPUT` |
| `workforce.employee.retire` | `vyasa workforce employee retire --root R --id I` | `root, id` | `{id, status: retired, retired_at}` | `INVALID_INPUT` |

`employee save --file -` reads JSON from standard input (256 KiB at most). There is no delete and no restore. A save with an existing `id` updates that employee; the id, scope, team, role and slug are immutable after creation.

## 4. Error Model

| Condition | Error code | Response shape | Safe to show |
|---|---|---|---|
| Missing or invalid field, unknown scope/team/role/skill, cross-scope reference, self-report, reporting cycle, retired or missing manager, credential field, unknown field, absolute or escaping knowledge path, unknown id, retire twice | `INVALID_INPUT` | message naming the field, id, manager, or cycle; no file written | Yes |
| Disk read or write failure, unparsable file | `INTERNAL_ERROR` on write, or an `invalid[]` entry with the id and a reason on read | no partial file; valid siblings still returned | Yes, without a path |

No error carries an absolute path, repository content, or a credential.

## 5. Trust Boundary

- **Trusted configuration:** the workspace root and the owner-written employee file under the workforce data folder.
- **Untrusted data:** any hand-edited or copied employee file until validated. Files are parsed as data and never executed.
- **Knowledge paths:** stored as relative references and not read by this change. Only relative paths resolving inside the workspace or data folder are accepted; absolute paths and `..` escapes are refused. A later brief change reads them as bounded text.
- **Ownership:** the employee record is owned by the workforce. It never writes a project fact or a repository file, and it has no authentication or remote identity.
- **Local only:** files and identifier rows are machine-local and never synchronized.

## 6. Data Model

### File

`<data>/workforce/<workspace-key>/<scope-id>/employees/<employee-id>.md`

| Field | Type | Required | Constraint |
|---|---|---|---|
| `id` | string | on read | allocated identifier; immutable |
| `scope_id` | string | yes | existing scope |
| `team_id` | string | yes | team in the same scope |
| `role_id` | string | yes | role in the same scope |
| `name` | string | yes | 1 to 120 characters, sanitized |
| `goal` | string | yes | 1 to 500 characters |
| `backstory` | string | yes | 1 to 2000 characters |
| `skills` | string[] | no | at most 8; each an existing skill id |
| `knowledge_paths` | string[] | no | at most 8; relative only; inside the workspace or data folder |
| `reports_to` | string or null | no | active employee in the same scope; no cycle |
| `status` | `active` or `retired` | yes | set by create and retire |
| `retired_at` | timestamp or null | no | set on retirement |

Front matter uses one `key: <JSON value>` line per field, parsed with `json.loads`, as in rules. No YAML dependency and nothing is evaluated. Writes are atomic. Integrity rules: one manager at most; the manager graph in a scope is acyclic; a retired employee is never a manager; every skill id exists; every knowledge path is relative and inside an allowed root; an unknown field, including `password`, `email`, `token`, or `sign_in`, is refused.

### SQLite

No new table. Employee identifiers use the `workforce_identifiers` row from `be-workforce-definitions` with `kind = 'employee'`, `scope_id` set, and state `active` or `retired`. Retirement updates the file and sets the identifier row to `retired`; the row is never deleted or reused.

## 7. Migrations and Backward Compatibility

No migration. The employee kind is reserved in `0021_workforce_definitions.sql`, so this change is additive on top of `be-workforce-definitions`. An index or data folder without employee records simply lists none. Rollback deletes the `employees/` folder; identifier rows can remain retired harmlessly.

## 8. Traceability

| Requirement | Operation | Field or rule | Acceptance scenario |
|---|---|---|---|
| FR-033 employee record | `workforce.employee.save/get/list` | required fields; same-scope team and role | Create an employee from a role; Unknown role or team; Cross-scope reference |
| FR-033 no sign-in | `workforce.employee.save` | unknown fields, including credential fields, refused | A credential field is refused; A stored employee has no authentication |
| FR-033 reporting line | `workforce.employee.save` | `reports_to`; active, same scope, acyclic | A valid reporting line; A reporting cycle is refused; A retired manager is refused |
| FR-033 skills and knowledge | `workforce.employee.save/get` | skill ids and relative knowledge paths; `missing_knowledge[]` | Unknown skill; An escaping path is refused; A missing knowledge path is reported |
| FR-033 retirement | `workforce.employee.retire` | status and `retired_at`; no deletion | Retire and keep the record; History is not deleted; Retire twice |
| Q7 stable ids | identifier allocation | scope id plus slug plus sequence; rename stable; no reuse | Rename keeps the id; A retired id is not reused |
| Local/explicit | every query | no write, no agent, no knowledge read | Query is read-only |

## 9. Contract Review

- [x] Every affected operation is listed with request, response, and errors.
- [x] The error model states which conditions produce which error.
- [x] The trust boundary is stated per operation, including path escape and credential fields.
- [x] The data model states the invariants the files and index must hold.
- [x] Migration and backward compatibility are stated.
- [x] Every in-scope requirement is traced to an operation or rule.
- [x] No unresolved contract question remains.

**Status:** Draft / Ready for design
