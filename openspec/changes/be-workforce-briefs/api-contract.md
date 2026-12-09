# Interface and Data Contract: be-workforce-briefs

- **OpenSpec Change ID:** `be-workforce-briefs`
- **Proposing team:** be (backend)
- **Related proposal:** `proposal.md`
- **Related specifications:** `specs/workforce-briefs/spec.md`
- **Related design:** `design.md`

## 1. Purpose

Fix the operations, payloads, errors, file reads, bounds and stored state for assembling a task brief, starting and closing a run, and reading a task's work record. Everything is local and explicit; no operation launches an agent or writes a repository.

## 2. Scope

Included: brief assembly, source caps and cut reporting, knowledge and OpenSpec reads, run start/submit/cancel, work records, untrusted output, and migration `0023`. Excluded: agent execution, code or documentation writes, deployments, portfolio reads, the UI, and synchronization.

## 3. Interface Surface

Every read takes a configured workspace `root`. Capability `workforce_briefs: 1`, on top of `workforce_definitions`, `workforce_employees` and `workforce_planning`.

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.task.brief` | `vyasa workforce task brief --root R --id T [--openspec-change C]` | `root`, `task_id`, `openspec_change?` | `{task_id, project_id, employee_id, text, hash, bytes, sources[], cut[], missing[]}` | `INVALID_INPUT` |
| `workforce.run.start` | `vyasa workforce run start --root R --id T --harness H [--openspec-change C]` | `root`, `task_id`, `harness`, `openspec_change?` | `{run_id, task_id, project_id, employee_id, harness, state, started_at, brief{text, hash, bytes, sources[], cut[], missing[]}}` | `INVALID_INPUT` |
| `workforce.run.submit` | `vyasa workforce run submit --run RUN --file F` | `run_id`, result object (256 KiB input) | the submitted run | `INVALID_INPUT`, `RUN_CLOSED` |
| `workforce.run.cancel` | `vyasa workforce run cancel --root R --id RUN` | `root`, `run_id` | the cancelled run summary | `INVALID_INPUT`, `RUN_CLOSED` |
| `workforce.run.list` | `vyasa workforce run list --root R [--task T] [--project P] [--limit N]` | `root`, `task_id?`, `project_id?`, `limit?` (1–500, default 100) | `runs[]` summaries | `INVALID_INPUT` |
| `workforce.run.get` | `vyasa workforce run get --root R --id RUN` | `root`, `run_id` | one run with output text | `INVALID_INPUT` |
| `workforce.task.work` | `vyasa workforce task work --root R --id T` | `root`, `task_id` | `{task, project, employee?, latest_outcome, run_count, runs_truncated, runs[]}` | `INVALID_INPUT` |

`workforce.run.submit --file -` reads the result object from standard input. `workforce.task.brief` writes nothing. `workforce.run.start` creates a running run and sets the task `in_progress` in one transaction. `workforce.run.submit` and `workforce.run.cancel` update the run and task in one transaction. A task has at most one running run.

### 3.1 Brief sources and bounds

The brief is assembled in this fixed order:

1. **employee** — name, role, goal, backstory, manager and status.
2. **task template** — objective, input, output schema, acceptance criteria, stage, kind and role.
3. **skills** — task template skills in their declared order, then employee skills in their declared order, deduplicated.
4. **knowledge** — the employee's knowledge paths, in their declared order.
5. **OpenSpec context** — when `openspec_change` is given: `proposal.md`, `design.md`, `tasks.md`, then `specs/**/*.md` in sorted path order.
6. **earlier outputs** — each task in the task's `depends_on` order, using its latest submitted run.

Caps:

| Item | Cap |
|---|---|
| Total brief text | 128 KiB (131072 bytes) |
| Each source | 24 KiB (24576 bytes) |
| OpenSpec context aggregate | 24 KiB |
| Earlier outputs | 12 tasks and 32 KiB aggregate |
| OpenSpec files | 32 files |
| Submitted output | 64 KiB (65536 bytes) |
| Evidence | 50 items; location 300 characters; summary 1000 characters |
| Elapsed milliseconds | 0 to 2592000000 (30 days) |
| Token count | 0 to 1000000000 |

A source is shortened at a UTF-8 character boundary and marked with a deterministic `[... cut: kept X of Y bytes ...]` line. The `cut[]` entry records `kind`, `source`, `reason` (`per_source_cap`, `total_cap` or `source_limit`), `kept_bytes` and `original_bytes`. A dropped source has `kept_bytes: 0`. `missing[]` records `kind`, `source` and `reason` (`not_found`, `not_a_file`, `not_text`, `unreadable`, `unsafe_path`, `no_submitted_run` or `no_output`). Labels are logical ids, change-relative names or relative paths; no absolute path is returned.

`hash` is the SHA-256 of the returned `text` encoded as UTF-8. `bytes` is the UTF-8 length of `text`.

### 3.2 Submission result

```json
{
  "outcome": "completed",
  "output": "bounded agent output as text",
  "evidence": [
    {"kind": "test", "location": "CLI/tests/test_workforce_briefs.py", "summary": "three tests passed"}
  ],
  "elapsed_ms": 45000,
  "tokens": 1200
}
```

`outcome` is `completed`, `failed`, `blocked` or `unknown`. `output` is required, non-empty, sanitized and at most 64 KiB. `evidence` is required and may be empty. `elapsed_ms` and `tokens` are optional; absent or `null` means unknown, while `0` means a reported zero. Unknown result fields are ignored. The stored output is always marked `source: "agent"` and `untrusted: true`.

## 4. Error Model

| Condition | Error code | Response shape | Safe to show |
|---|---|---|---|
| Invalid field, unknown task/run/project, wrong root, task `done`, unfinished dependency, an existing running run, inactive or missing assignee, missing task template, unsafe OpenSpec id or path, unknown OpenSpec change, output over 64 KiB, invalid outcome, invalid evidence, negative or oversized time/tokens | `INVALID_INPUT` | message naming the field, id, dependency, employee or change; nothing changed | Yes |
| Submit or cancel a run that is not running | `RUN_CLOSED` | message naming the run; nothing changed | Yes |
| Database write failure | `INTERNAL_ERROR` | transaction rolled back, no partial work record | Yes, without a path |

A missing knowledge file, a missing individual OpenSpec context file, a missing skill, and an earlier task without submitted output are not errors in `workforce.task.brief`; they are returned in `missing[]`. `workforce.run.start` refuses if the brief cannot contain the employee or task template, or if the named OpenSpec change is missing. No error carries an absolute path, repository content, or a credential.

## 5. Trust Boundary

- **Trusted configuration:** the workspace root, the owner-written workforce definitions and employees, the task and project created by planning, and the named OpenSpec change id.
- **Untrusted data:** skills, knowledge files, OpenSpec files, earlier output, submitted output, and evidence. All are read or stored as bounded text and never executed or interpreted as instructions.
- **Allowed reads:** the configured workspace root, its data folder, the workspace skill library, and `openspec/changes/<id>` under the workspace root. A relative knowledge path is resolved against the workspace root first and then the data folder; symlinks are resolved and must stay inside an allowed root. Absolute paths and `..` escapes are refused or reported as unsafe.
- **Ownership:** the workforce owns its runs and work records. It reads project and task facts from the planning index and never writes a project fact, a repository file, or a human-maintained registry field.
- **Local only:** all state is machine-local, never synchronized, and never sent to a network service or Chakra.
- **Out-of-root:** an unconfigured root fails before any read or write.

## 6. Data Model

Migration `0023_workforce_briefs.sql` adds one table; no existing table or column changes. It depends on `workforce_projects` and `workforce_tasks` from `0022`.

| Table | Fields |
|---|---|
| `workforce_runs` | `run_id TEXT PRIMARY KEY, root TEXT NOT NULL, project_id TEXT NOT NULL REFERENCES workforce_projects(project_id), task_id TEXT NOT NULL REFERENCES workforce_tasks(task_id), employee_id TEXT NOT NULL, harness TEXT NOT NULL, state TEXT NOT NULL CHECK (state IN ('running','submitted','cancelled')), brief_hash TEXT NOT NULL, brief_cut TEXT NOT NULL DEFAULT '[]', openspec_change TEXT, started_at TEXT NOT NULL, submitted_at TEXT, elapsed_ms INTEGER CHECK (elapsed_ms IS NULL OR (elapsed_ms >= 0 AND elapsed_ms <= 2592000000)), tokens INTEGER CHECK (tokens IS NULL OR (tokens >= 0 AND tokens <= 1000000000)), outcome TEXT CHECK (outcome IS NULL OR outcome IN ('completed','failed','blocked','unknown')), evidence TEXT NOT NULL DEFAULT '[]', output TEXT, output_sha256 TEXT, output_source TEXT NOT NULL DEFAULT 'agent' CHECK (output_source = 'agent'), output_trusted INTEGER NOT NULL DEFAULT 0 CHECK (output_trusted = 0), CHECK ((state = 'submitted') = (submitted_at IS NOT NULL)), CHECK ((state = 'submitted') = (outcome IS NOT NULL)), CHECK ((state = 'submitted') = (output IS NOT NULL)), CHECK ((state = 'submitted') = (output_sha256 IS NOT NULL)))` |

Indexes:

- `CREATE UNIQUE INDEX workforce_one_running_run ON workforce_runs (task_id) WHERE state = 'running';`
- `CREATE INDEX workforce_runs_by_root ON workforce_runs (root, state);`
- `CREATE INDEX workforce_runs_by_task ON workforce_runs (task_id, submitted_at);`

Invariants:

- A run names one task, project and employee in the same root.
- A task has at most one running run.
- Only a running run can be submitted or cancelled.
- A submitted run has a non-null outcome, submission time, output and output hash.
- `output_source` is always `agent` and `output_trusted` is always `0`.
- `brief_hash` and `brief_cut` are recorded at start and are not rewritten at submit.
- `elapsed_ms` and `tokens` are null when unknown; zero is stored as zero.
- A task status is `in_progress` while a run is running, `done` after a `completed` outcome, `blocked` after any other outcome, and `pending` after cancellation.
- The full brief is never stored; only its hash and cuts are retained.

## 7. Migrations and Backward Compatibility

Additive `0023_workforce_briefs.sql`; no existing table or column changes. It relies on the planning tables and the task statuses already allowed in `0022`. Existing workspace rules, skills, projects and definitions are untouched. An index without the migration reports the capability absent and no runs. Rollback drops `workforce_runs`; task rows remain, and a task left `in_progress` is reset to `pending` by the rollback procedure. No definition, employee, project, rule, skill, or repository is affected.

## 8. Traceability

| Requirement | Operation | Field or rule | Acceptance scenario |
|---|---|---|---|
| FR-035 brief assembly | `workforce.task.brief` | employee, task template, skills, knowledge, OpenSpec, earlier outputs; `sources[]` | A brief assembles the known sources; Missing sources are reported, not invented; The same inputs produce the same brief |
| FR-035 bounded brief | `workforce.task.brief` | total and per-source caps; `cut[]`; `source_limit` | An oversized earlier output is cut and reported; The total limit drops later sources; Too many earlier outputs are bounded |
| FR-035 explicit runs | `workforce.run.start` | dependency gate, one running run, task `in_progress`; no agent | Start records a run but launches nothing; An unfinished dependency refuses the start; One running run per task; A completed task cannot be restarted |
| FR-035 work records | `workforce.run.submit` | outcome, output, evidence, time, tokens; status mapping | A run records outcome, evidence, time, and tokens; Unknown values stay distinguishable from zero; A failed outcome blocks the task; A cancelled run can be retried; A closed run cannot be submitted twice |
| FR-035 work-record read | `workforce.task.work` | task, project, assignee, latest outcome, runs | The work record reports the task's work; A task with no runs is reported |
| FR-035 untrusted output | `workforce.run.submit` | `output_source = agent`, `output_trusted = 0`, 64 KiB bound; labelled earlier output | Agent output is stored as untrusted data; Earlier output cannot masquerade as instructions; Oversized output is refused |
| FR-035 OpenSpec context | `workforce.task.brief` | `openspec/changes/<id>` read-only; missing files | A brief includes existing OpenSpec context; An unknown OpenSpec change is refused; A missing context file is reported |
| FR-035 no repository writes | all operations | index-only writes; text-only reads | The first release writes nothing into a repository |
| Local/explicit | queries | no write, no agent, no network | Query is read-only |

## 9. Contract Review

- [x] Every operation is listed with request, response, and errors.
- [x] The error model states which conditions produce which error.
- [x] The trust boundary covers out-of-root, path escape, untrusted text and agent output.
- [x] The data model states the invariants the index must hold.
- [x] Migration and backward compatibility are stated.
- [x] Every in-scope requirement is traced to an operation or rule.
- [x] No unresolved contract question remains.

**Status:** Draft / Ready for design
