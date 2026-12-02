# Tasks: be-remove-mcp

Depends on `be-adhara-cli-runtime` slices 2.1 to 2.4 being complete and verified.

## Prerequisites

- [ ] 1.1 Retarget `be-find-related-projects` (proposal, specs, contract, tasks) from an MCP tool to the CLI action `project.related`, before it is implemented.
- [ ] 1.2 Write the decision `mcp-removed-cli-is-the-interface`; mark `stdio-only-mcp-transport` deprecated.

## Vertical slices

- [ ] 2.1 Test mapping table: each MCP test to its action test; prove parity while both exist.
- [ ] 2.2 Delete `adapters/mcp`, the `mcp` extra, `vyasa-mcp`, the tool snapshot and the MCP tests.
- [ ] 2.3 Retire knowledge `architecture/mcp-interface*` and `technologies/mcp-protocol`; fix indexes, glossary, links and the product vision.
- [ ] 2.4 Delete skills `mcp-contract-review` and `mcp-server-review`; update `skills/README.md`, `openspec/config.yaml` and schema references; run `sync_skills.py --prune`.
- [ ] 2.5 Reword the `profile-context` and `project-dependencies` requirements (MCP tool to CLI action).

## Verification and closeout

- [ ] 3.1 Run the `mcp` search from the success criteria; all verifier scripts and pytest green.
- [ ] 3.2 Rename the `mcp-server` capability at archive time; neat-freak closeout.
