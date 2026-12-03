# Interface and Data Contract: be-agent-usage-index

- **OpenSpec Change ID:** `be-agent-usage-index`
- **Proposing team:** be
- **Related:** `proposal.md`, `specs/agent-usage-index/spec.md`, `design.md`

## 1. Purpose

Three runtime actions (and matching `vyasa usage …` CLI commands) over a local usage index. Capability `agent_usage: 1`.

## 2. Scope

In: `usage.refresh`, `usage.summary`, `usage.query`, migration `0014`. Out: Antigravity, sync, UI.

## 3. Interface Surface

| Operation | Kind | Access | Input | Success output | Errors |
|---|---|---|---|---|---|
| `usage.refresh` | action (writes index) | Reads agent log folders; writes the index | none | `agents`: list of `{agent, status ok\|no_data\|unavailable, sources_read, sources_unchanged, records_read, records_skipped}`; `refreshed_at` | `UNAVAILABLE` no index; `INTERNAL_ERROR` |
| `usage.summary` | action (reads) | Index | none | `totals {input, output, cache_read, cache_write, total, sessions, est_cost, unpriced_tokens}`, `agents [{agent, status, first_day, last_day}]`, `refreshed_at`, `cost_note` | `UNAVAILABLE` |
| `usage.query` | action (reads) | Index | `group_by` (required: project\|workspace\|agent\|model\|day); optional `from`,`to` (YYYY-MM-DD), `agent`, `workspace`, `project_id`, project-search filters (`query,state,provider,identity_status,language,language_status,documentation_only,has_code,has_documentation,marker,marker_state,technology,activity`), `limit`, `cursor` | `groups [{key, label, project_id?, input, output, cache_read, cache_write, total, sessions, est_cost, unpriced_tokens, last_used}]`, `next_cursor`, `refreshed_at`, `cost_note` | `INVALID_INPUT`; `UNAVAILABLE` |

Envelope is the shared `{schema_version, data}`. `est_cost` is a number or null. The unmapped group has key `unmapped` and null `project_id`.

## 4. Error Model

| Condition | Code | Shape | Safe to show |
|---|---|---|---|
| Bad `group_by`, date, field, cursor or limit | `INVALID_INPUT` | protocol error, message names the field | Yes |
| Index file absent | `UNAVAILABLE` | "The index is not available. Run a scan first." | Yes |
| Unexpected failure | `INTERNAL_ERROR` | generic message, no path | Yes |

An agent log that cannot be read is not an error: it is `unavailable` for that agent. Errors never include log contents or paths.

## 5. Trust Boundary

Log folders are fixed per agent under the user's home (overridable by `VYASA_CLAUDE_DIR`, `VYASA_CODEX_DIR`, `VYASA_OPENCODE_DB` for tests and non-default installs); they are trusted locations with untrusted contents. Records are parsed as data with bounded line length and count per source; nothing is executed; the OpenCode database is opened read-only. Session folders are used only to match checkouts; results expose no folder. Usage is machine-local and excluded from profiles, reports and sync.

## 6. Data Model

`usage_facts` — primary key (`agent`, `source`, `session_id`, `day`, `model`, `folder_key`)
- `agent` in (`claude`,`codex`,`opencode`); `source` the log file (never returned); `session_id`; `day` `YYYY-MM-DD` (UTC); `model` (empty if unknown)
- `folder_key` (session folder normalized as `checkouts.path_key`); `project_id` NULL (FK `projects` ON DELETE SET NULL) and `root` NULL, both computed at refresh
- `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_write_tokens`, `reasoning_tokens` ≥ 0 (reasoning is a subset of output); `calls`; `reported_cost` NULL; `last_ts`

`usage_sources` — (`agent`, `source`): `size`, `mtime_ns`, `read_at`, `records_read`, `records_skipped`.
`usage_calls` — (`agent`, `call_key`) → `source`: a call logged in more than one file (resumed sessions) is counted by the first source only.
`usage_state` — single row: `refreshed_at`.

Invariant: a source is replaced atomically (delete its facts, insert new, update `usage_sources`) in one transaction. Index at `usage_facts(project_id)` and `(day)`.

## 7. Normalization

- Claude: one fact per assistant record with `message.usage`, keyed by `message.id`+`requestId` (last wins); `<synthetic>` and zero-usage skipped; sidechain (subagent) records included. input = `input_tokens`, cache from `cache_read_input_tokens` / `cache_creation_input_tokens`.
- Codex: per `token_count` event with `total_token_usage`, the increase over the previous total in the same session; input = `input_tokens − cached_input_tokens`; output = `output_tokens` (already includes reasoning). Folder and model from `session_meta` / `turn_context`.
- OpenCode: per assistant `message` row with `tokens`; output = `output + reasoning`; cost from `cost`; folder from `path.cwd`.

## 8. Migration and Compatibility

Forward-only `0014_agent_usage.sql`, additive (new tables). Older clients ignore the tables and the capability. `PRAGMA user_version` 14. Rollout: backend first, then the UI change.

## 9. Traceability

Refresh → requirements "Refresh…", "Token counts…"; attribution → "Usage is attributed…"; `usage.query` → "Query groups usage", "Cost is an estimate"; `usage.summary` → "Summary and freshness"; trust boundary → "Usage stays local".

## 10. Open Questions

Cursor encoding: follow `project.search`. Antigravity: deferred.
