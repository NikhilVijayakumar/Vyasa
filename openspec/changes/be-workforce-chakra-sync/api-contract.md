# Interface and Data Contract: be-workforce-chakra-sync

- **OpenSpec Change ID:** `be-workforce-chakra-sync`
- **Capability:** `workforce_chakra_sync: 1`

## 1. Interface Surface

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.chakra.status` | `vyasa workforce chakra status --root R --scope I` | `root, scope_id` | `{configured, app_id?, last_synced_at?, pending_runs}` | `INVALID_INPUT` |
| `workforce.chakra.push` | `vyasa workforce chakra push --root R --scope I --app A` | `root, scope_id, app_id` | `{pushed{definitions, employees, projects, sprints, tasks, runs}, synced_at}` | `INVALID_INPUT`, `CHAKRA_UNAVAILABLE` |
| `workforce.chakra.pull` | `vyasa workforce chakra pull --root R --scope I --app A` | `root, scope_id, app_id` | `{imported{...}, quarantine[], synced_at}` | `INVALID_INPUT`, `CHAKRA_UNAVAILABLE` |

## 2. Migration `0025_workforce_chakra_sync.sql`

- `CREATE TABLE workforce_chakra_sync (root TEXT NOT NULL, scope_id TEXT NOT NULL, record_kind TEXT NOT NULL, record_id TEXT NOT NULL, remote_hash TEXT NOT NULL, synced_at TEXT NOT NULL, PRIMARY KEY (root, scope_id, record_kind, record_id));`

## 3. Trust Boundary
Never opens Chakra's SQLite files directly; communicates only over Chakra's documented CLI JSON protocol with bounded response size (<= 2 MiB) and timeout.
