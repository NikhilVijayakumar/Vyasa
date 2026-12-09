# Design: be-workforce-chakra-sync

## Architecture
- `adapters/chakra/client.py`: thin subprocess JSON client for `chakra <group> <command>` (injectable in tests; never called unless `workforce.chakra.push|pull` is invoked).
- `application/workforce_chakra_sync.py`:
  - `chakra_status`: read-only check of configuration and unsynced `workforce_runs`.
  - `chakra_push`: builds `chakra-bundle/1`, filters already-synced records by `remote_hash` in `workforce_chakra_sync`, pushes via client, and updates sync watermarks.
  - `chakra_pull`: queries Chakra `studio.*` / `workflow.*`, maps to `chakra-bundle/1`, and delegates to `workforce_bundle.import_bundle`.
- `operations.py`, `app.py`, `workforce_command.py`: register `workforce_chakra_sync: 1` and `vyasa workforce chakra status|push|pull`.
