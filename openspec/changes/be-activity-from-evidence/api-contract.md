# Interface and Data Contract: be-activity-from-evidence

- **OpenSpec Change ID:** `be-activity-from-evidence`
- **Related:** `proposal.md`, `specs/activity-from-evidence/spec.md`, `design.md`

## 1. Interface Surface

| Operation | Change |
|---|---|
| `workspace.list` / `query workspaces` | Each workspace gains `activity_days` (int, default 14). |
| `workspace.set_activity_days` / `vyasa workspace set-activity-days --root R --days N` | New. Input `root` (a configured workspace root), `days` (integer 1 to 3650). Output `{root, activity_days}`. Errors: `INVALID_INPUT`. Capability `workspace_settings: 1`. |
| `project.set_activity` | `activity` also accepts `auto` (clears the mark). |
| `project.search`, `analysis.repos`, `usage.query` | The `activity` filter means the effective activity. |
| `project.search` items, `project.get` | `activity` is the effective value; new `activity_mark` and `activity_source` (`mark`, `evidence`, `none`). |
| `analysis.repos` rows | Gain `last_change_at` (ISO time or null), `activity_days`, `activity_mark`, `activity_source`; `activity` is effective. |

## 2. Error Model

Invalid days or an unknown root: `INVALID_INPUT` with a message naming the field. No new codes. No error carries a path.

## 3. Trust Boundary

The file change time comes from file metadata (`stat`) of files already listed by the bounded, link-safe walk; no file is opened. The setting is local human-managed metadata, never synchronized, stored only in Vyasa's own data. A mark or a window can only be changed through these explicit operations, never by a scan.

## 4. Data Model

Migration `0018_activity_from_evidence.sql`:
- `language_observations.last_change_at TEXT` (null = unknown or failed).
- `workspace_settings (root TEXT PRIMARY KEY, activity_days INTEGER NOT NULL CHECK (activity_days BETWEEN 1 AND 3650))`. A workspace without a row uses 14.

Effective activity (one SQL expression shared by filter and rows): `COALESCE(p.activity, auto)` where `auto` compares `MAX(last_commit_at, last_change_at)` (falling back to `last_activity_at`) with `now - activity_days` for the primary checkout's workspace root.

## 5. Compatibility

Additive columns and table. Old clients keep working; `activity` changes meaning to effective with `activity_mark` carrying the old value. Reads below schema 18 report activity from the mark only. Rollout: backend first, then `ui-activity-from-evidence`.

## 6. Open Questions

None.
