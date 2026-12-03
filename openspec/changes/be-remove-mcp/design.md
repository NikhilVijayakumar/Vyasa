# Design: be-remove-mcp

## Scope and boundaries

Deletion plus relocation of tests. Domain and application layers are untouched. The profile guide, report template
and report text builders already live in the application layer; only their MCP wrappers are removed.

## Flow and failure handling

Order matters: (1) `be-adhara-cli-runtime` lands with every action and parity tests; (2) port each MCP test to an
action test and prove equal output against the MCP implementation while both exist; (3) delete the adapter, extra,
script, snapshot and tests; (4) update knowledge and skills; (5) run all verifiers. Never delete before parity is
proved.

## Quality attributes

- Traceability: a table in the tasks maps each deleted test to its replacement.
- Knowledge hygiene: `scripts/verify_knowledge.py` must pass after retiring concepts (indexes, glossary, links).
- Skills: `scripts/sync_skills.py --prune` after deleting two skills.
