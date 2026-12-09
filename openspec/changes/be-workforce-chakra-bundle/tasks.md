# Implementation Tasks: be-workforce-chakra-bundle

- **OpenSpec Change ID:** `be-workforce-chakra-bundle`
- **Status:** Implemented (57 tests passing)

## 1. Domain & Mapping
- [x] 1.1 Implement `domain/workforce_bundle.py`: `chakra-bundle/1` schema validation and Vyasa <-> Chakra field mapping.

## 2. Application Service
- [x] 2.1 Implement `export_bundle` (read-only, no path/credential leaks, `duration_s` and `hours` conversion).
- [x] 2.2 Implement `import_bundle` (additive import, `quarantine[]` for conflicts/invalid entries, untrusted input bounds).

## 3. Wiring, CLI & Verification
- [x] 3.1 Register `workforce_chakra_bundle: 1`, actions, and `vyasa workforce bundle export|import` CLI subcommands.
- [x] 3.2 Add `CLI/tests/test_workforce_chakra_bundle.py` (round-trip, quarantine, invalid schema, read-only export) and run `openspec validate be-workforce-chakra-bundle --strict`.
