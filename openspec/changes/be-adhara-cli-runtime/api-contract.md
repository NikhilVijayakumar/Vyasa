# Interface and Data Contract: be-adhara-cli-runtime

Status: Draft. Proposed contract for review. No schema migration and no change to stored data.

Transport: AdharaSutra CLI protocol 1.0 (newline-delimited JSON on stdin/stdout). Request
`{"kind":"request","protocol_version":"1.0","request_id":"...","action":"<id>","payload":{...}}`; the response `data` is
the existing Vyasa envelope `{ "schema_version": "1", "data": ... }` unless noted. Read actions never scan or write.

## Actions

| Action | Kind | Payload | Replaces |
|---|---|---|---|
| `system.hello`, `system.help`, `system.health`, `system.cancel` | framework | per framework | none |
| `backend.version` | read | none | `query version` |
| `backend.capabilities` | read | none | `query capabilities` |
| `index.status` | read | none | `query status` |
| `workspace.list` | read | none | `query workspaces` |
| `workspace.add` | write | `root` | `workspace add --root` |
| `workspace.set_name` | write | `root`, `name` | `workspace set-name` |
| `technology.list` | read | none | `query technologies` |
| `project.search` | read | `query`, `state`, `provider`, `identity_status`, `language`, `language_status`, `documentation_only`, `marker`, `marker_state`, `technology`, `workspace`, `activity`, `sort`, `limit`, `cursor` (a superset of the CLI flags) | `query search` |
| `project.get` | read | `project_id` | `query project` |
| `project.dependencies` | read | `project_id` | `query dependencies` |
| `project.context` | read | `project_id` | `query context` |
| `project.report` | read | `project_id`, optional `section` | MCP report tool |
| `project.related` | read | `project_id`, `relationship_types`, `limit`, `cursor` | change `be-find-related-projects` |
| `project.set_activity` | write | `project_id`, `activity` (`active` or `inactive`) | `project set-activity` |
| `profile.guide` | read | none | MCP `get_profile_guide` |
| `report.template` | read | none | MCP `get_report_template` |
| `scan.run` | action starting a job | optional `workspace` or optional `project_id`, not both; returns `{ job_id }` | `scan` |

Payload fields are the current argparse arguments, unchanged. A field not accepted by the current CLI is rejected with
`INVALID_INPUT`.

## Events

`scan.progress` `{ roots_done, roots_total, root, status }`, one per workspace root finished, correlated by `job_id`;
`scan.partial` `{ reason: "cancelled", roots_done, roots_total }` when a cancelled scan stopped between roots.
A project scan emits no progress event. The `root` value is a configured workspace root, already returned by
`workspace.list`. Progress is per root, not per checkout, because a root is the unit the scanner stores atomically.

The job result is `{ scope, status, roots_done, roots_total, roots: [{ root, status, counts, repositories }] }` for a
workspace scan, or `{ scope: "project", ...project scan result }`; read it with `system.jobs.get`.

## Errors

Protocol error `code` is the existing Vyasa code. The framework knows only its own codes, so it labels Vyasa codes with
category `internal` and `retryable` null; callers key on `code` alone. Payload validation failures use the framework code
`ACTION_VALIDATION_FAILED`.

## Invariants and trust boundary

- Cancellation is cooperative: the root being scanned finishes and is committed, then the job stops; roots not reached
  are not claimed as scanned or absent.
- The index stays single-writer (`index-lifecycle-and-single-writer`); `scan.run` and the write actions take the lock.
- Untrusted repository text is returned as data marked `declared`, never executed.
- Path-free by default for agent-facing text; UI-only local fields keep their current rules in desktop-query.

## Compatibility

`vyasa query ...` output stays byte-compatible. Action ids are new and versioned by protocol version: adding an action
is compatible, renaming one is a major change.
