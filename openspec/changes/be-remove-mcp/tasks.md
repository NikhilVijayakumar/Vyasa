# Tasks: be-remove-mcp

Depends on `be-adhara-cli-runtime` slices 2.1 to 2.4 being complete and verified.

## Prerequisites

- [x] 1.1 `be-find-related-projects` was already implemented in the query layer (`find_related_projects`); the action `project.related` now serves it and its MCP tool is deleted. That change's own artifacts still describe an MCP tool and must be reworded before it is archived.
- [x] 1.2 Decision `mcp-removed-cli-is-the-interface` written; `stdio-only-mcp-transport` is `deprecated` with `superseded_by`. `verify_knowledge.py` passes (161 concepts).

## Vertical slices

- [x] 2.1 Test mapping (37 tests in `test_mcp_server.py` and 17 in `test_report_tools.py`): 25 + 16 ported unchanged in scenario to `tests/test_runtime_queries.py` and `tests/test_runtime_reports.py` (50 passing cases, driven through the actions by `tests/actions_support.py`). 13 tool-only tests have no action equivalent and were dropped: tool count, read-only annotations, snapshot, no-path-in-schema, unregistered tool, one-id schema for dependencies, bounded schema for related, guide takes no schema input, context tool description pinned, report tool schema, stdio subprocess, core-without-SDK, entry-point SDK hint. Input and error behavior they guarded is covered by the action validation tests in `tests/test_adhara_runtime.py`. The unexpected-error test now expects the framework's generic `RUNTIME_EXECUTION_FAILED`.
- [x] 2.2 Deleted `adapters/mcp`, the `mcp` extra, the `vyasa-mcp` script, the tool snapshot and both MCP test files. Backend suite: 1178 passed, 11 skipped (`test_standalone_install.py` excluded, see be-cli-build-and-install). `adhara verify --strict` passes with the `vyasa-mcp` baseline entry removed. Still referencing MCP, deliberately left for `be-cli-build-and-install`: `scripts/build_mcp.py`, `.env.example` (`VYASA_MCP_OUT`), `docs/setup.md`, and a `vyasa-mcp` path in one `test_workspace_config.py` case.
- [ ] 2.3 Retire knowledge `architecture/mcp-interface*` and `technologies/mcp-protocol`; fix indexes, glossary, links and the product vision.
- [ ] 2.4 Delete skills `mcp-contract-review` and `mcp-server-review`; update `skills/README.md`, `openspec/config.yaml` and schema references; run `sync_skills.py --prune`.
- [ ] 2.5 Reword the `profile-context` and `project-dependencies` requirements (MCP tool to CLI action).

## Verification and closeout

- [ ] 3.1 Run the `mcp` search from the success criteria; all verifier scripts and pytest green.
- [ ] 3.2 Rename the `mcp-server` capability at archive time; neat-freak closeout.
