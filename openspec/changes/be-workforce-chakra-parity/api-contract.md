# Interface and Data Contract: be-workforce-chakra-parity

- **OpenSpec Change ID:** `be-workforce-chakra-parity`
- **Capability:** `workforce_chakra_parity: 1`

## 1. Interface Surface

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.sprint.create` | `vyasa workforce sprint create --root R --file F` | `root`, `{scope_id, name, start_date?, end_date?, goal?}` | `{sprint_id, scope_id, status: "planned"}` | `INVALID_INPUT` |
| `workforce.sprint.list` | `vyasa workforce sprint list --root R [--scope I]` | `root, scope_id?` | `{sprints[]}` | `INVALID_INPUT` |
| `workforce.sprint.start` | `vyasa workforce sprint start --root R --id S` | `root, sprint_id` | `{sprint_id, status: "active"}` | `INVALID_INPUT` |
| `workforce.sprint.close` | `vyasa workforce sprint close --root R --id S [--carry-to S2]` | `root, sprint_id, carry_to?` | `{sprint_id, status: "closed", moved}` | `INVALID_INPUT` |
| `workforce.task.plan` | `vyasa workforce task plan --root R --id T [--sprint S] [--estimate H] [--priority P]` | `root, task_id, sprint_id?, estimate_h?, priority?` | updated task | `INVALID_INPUT` |
| `workforce.report.timesheet` | `vyasa workforce report timesheet --root R --group-by G [--from D] [--to D]` | `root, group_by (person\|task\|sprint), from?, to?` | `{groups[{key, label, hours, tokens_in, tokens_out, tokens, runs}], total_hours}` | `INVALID_INPUT` |
| `workforce.report.sprint` | `vyasa workforce report sprint --root R --id S` | `root, sprint_id` | `{sprint_id, tasks_total, tasks_done, estimate_h, logged_hours, tokens}` | `INVALID_INPUT` |

Existing operations extended backward-compatibly:
- `workforce.run.submit`: accepts optional `model` (string <= 120), `tokens_in` (int >= 0), `tokens_out` (int >= 0).
- `workforce.project.plan`: accepts `"human"` or `"human:<label>"` in `assignments`.
- `workforce.task.save` (template): accepts optional `retry_max` (0..20), `reviewer_role_id`, `validation_rules` (string[] <= 20).

## 2. Migration `0024_workforce_chakra_parity.sql`

- `ALTER TABLE workforce_runs ADD COLUMN model TEXT;`
- `ALTER TABLE workforce_runs ADD COLUMN tokens_in INTEGER CHECK (tokens_in IS NULL OR tokens_in >= 0);`
- `ALTER TABLE workforce_runs ADD COLUMN tokens_out INTEGER CHECK (tokens_out IS NULL OR tokens_out >= 0);`
- `ALTER TABLE workforce_runs ADD COLUMN attempt INTEGER NOT NULL DEFAULT 1;`
- `CREATE TABLE workforce_sprints (sprint_id TEXT PRIMARY KEY, root TEXT NOT NULL, scope_id TEXT NOT NULL, name TEXT NOT NULL, start_date TEXT, end_date TEXT, goal TEXT NOT NULL DEFAULT '', status TEXT NOT NULL CHECK (status IN ('planned', 'active', 'closed')), created_at TEXT NOT NULL);`
- `CREATE UNIQUE INDEX workforce_one_active_sprint ON workforce_sprints (root, scope_id) WHERE status = 'active';`
- `ALTER TABLE workforce_tasks ADD COLUMN sprint_id TEXT;`
- `ALTER TABLE workforce_tasks ADD COLUMN estimate_h REAL CHECK (estimate_h IS NULL OR (estimate_h >= 0 AND estimate_h <= 1000));`
- `ALTER TABLE workforce_tasks ADD COLUMN priority INTEGER CHECK (priority IS NULL OR (priority >= 1 AND priority <= 5));`

## 3. Trust Boundary

All new fields are machine-local; `model`, `tokens_in`, `tokens_out` from `run.submit` remain untrusted agent telemetry. Reports are strictly read-only.
