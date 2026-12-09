# Implementation Tasks: be-workforce-chakra-sync

- **OpenSpec Change ID:** `be-workforce-chakra-sync`
- **Status:** Implemented (59 tests passing)

## 1. Migration & Client Adapter
- [x] 1.1 Add migration `0025_workforce_chakra_sync.sql` and migration-chain test from `0024`.
- [x] 1.2 Implement `adapters/chakra/client.py` with bounded JSON subprocess transport and `CHAKRA_UNAVAILABLE` error handling.

## 2. Sync Service & Wiring
- [x] 2.1 Implement `application/workforce_chakra_sync.py` (`chakra_status`, idempotent `chakra_push`, `chakra_pull` via `workforce_bundle.import_bundle`).
- [x] 2.2 Register `workforce_chakra_sync: 1`, actions, and `vyasa workforce chakra status|push|pull` CLI subcommands.

## 3. Verification
- [x] 3.1 Add `CLI/tests/test_workforce_chakra_sync.py` (unconfigured status, idempotent push, pull with quarantine, Chakra unavailable) and run `openspec validate be-workforce-chakra-sync --strict`.
