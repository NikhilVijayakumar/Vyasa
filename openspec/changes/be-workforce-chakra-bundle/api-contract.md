# Interface and Data Contract: be-workforce-chakra-bundle

- **OpenSpec Change ID:** `be-workforce-chakra-bundle`
- **Capability:** `workforce_chakra_bundle: 1`

## 1. Interface Surface

| Operation | CLI | Input | Success output | Errors |
|---|---|---|---|---|
| `workforce.bundle.export` | `vyasa workforce bundle export --root R --scope I [--out F]` | `root, scope_id` | `{schema_version: "chakra-bundle/1", scope, divisions[], stages[], role_templates[], task_templates[], workflows[], virtual_employees[], skills[], projects[], sprints[], tasks[], worklog[]}` | `INVALID_INPUT` |
| `workforce.bundle.import` | `vyasa workforce bundle import --root R --file F` | `root, bundle` (<= 2 MiB) | `{scope_id, imported{...}, quarantine[{kind, id, reason}]}` | `INVALID_INPUT` |

## 2. Trust Boundary
Imported bundles are untrusted JSON: closed field validation, relative-path checks on `knowledge_paths`, no execution of skill files, no credential fields, and no writes outside `<data>/workforce/`, `<data>/skills/`, and `workforce_identifiers`.
