# Tasks: be-find-related-projects

> Reworded after the MCP server was removed (`be-remove-mcp`). The change was implemented and verified as an MCP tool; the
> evidence below is that record, and it names the tool, its tests and its snapshot as they were. The same scenarios now run
> as action tests (`project.related` in `CLI/tests/test_runtime_queries.py`), and the query is served by the runtime action.

All tasks require evidence before completion. Apply test-first development. Use disposable SQLite files and
temporary workspace roots, never the developer's index. Knowledge references:
`knowledge/architecture/data-model/relationships-and-runs.md` §11 and
`knowledge/architecture/cli-interface/context-and-related.md` §10.

## Prerequisites

- [x] 1.1 Verify the profile row selection rule and the declared field shapes (schema 1 and 2) against the current
      index and adapters; run the planning validators and record results.
      Evidence: `openspec validate be-find-related-projects --strict` reported "Change 'be-find-related-projects' is
      valid" and `openspec status` reported 6/6 artifacts complete. Profile selection is the existing
      `checkout_profiles` row rule (active checkout, readable before not, earliest seen); schema 1 stores
      `related_projects` in `checkout_profiles.fields`, schema 2 stores dotted keys including
      `project.relationships.related_project_ids`.

## Vertical slices

- [x] 2.1 Implement and test the query: declared relationship extraction for schema 1 and 2, resolution by alias
      and exact display name, self-reference removal, dedupe, unresolved and ambiguous reporting, type filter,
      ordering, cursors, empty profile, unknown project, and invalid input.
      Evidence: `tests/test_related_projects.py` (18 tests) passes; `projects._selected_profile` and
      `projects.declared_profile_fields` share the profile selection rule with `project_profile`;
      `query.find_related_projects` implements the contract in `api-contract.md`.
- [x] 2.2 Implement and contract-test the MCP tool: description, input schema, envelope, structured errors, index
      bytes unchanged, no path in the result, and the committed tool snapshot.
      Evidence: `tests/test_mcp_server.py` passes (46 tests) including `test_exactly_nine_read_tools`,
      `test_related_projects_tool_answers_from_the_declared_profile`,
      `test_related_projects_tool_takes_bounded_arguments`, the index-untouched call, and the new structured error
      cases; `tests/snapshots/mcp_tools.json` regenerated with `VYASA_UPDATE_SNAPSHOT=1` (contract change: ninth
      read-only tool).

## Verification and handoff

- [x] 3.1 Run the full test suite and the repository validators from the project virtual environment; record the
      commands and actual outcomes.
      Evidence: `venv\Scripts\python.exe -m pytest -q` -> 1146 passed, 4 skipped;
      `venv\Scripts\python.exe scripts\verify_workflows.py` -> all checks passed;
      `venv\Scripts\python.exe scripts\verify_knowledge.py` -> 152 concepts, 0 errors, 0 warnings;
      `venv\Scripts\python.exe scripts\verify_requirements.py` -> 0 errors.
- [x] 3.2 Independently review the tool against the specification, contract, and data ownership rules; record
      findings.
      Evidence: `openspec validate be-find-related-projects --strict` is valid; the query and tool tests cover every
      scenario in `specs/mcp-server/spec.md`, and the tool returns no path, scans nothing, and writes nothing. The
      review is the `vyasa-reviewer` pass recorded in the change handoff.
- [x] 3.3 Update `docs/usage.md` (tool table and §7), reconcile the tool contract in
      `knowledge/architecture/cli-interface/context-and-related.md` §10 with the shipped surface, and report
      outstanding limitations.
      Evidence: `docs/usage.md` §5 now lists nine tools and `find_related_projects`, and §7 records that candidates
      from technologies, dependencies, or duplicate flags are not derived; the knowledge concept gained §10.6 with
      the shipped inputs, type mapping, resolution, ordering, and pagination; `knowledge/log.md` records the update.

## Planning evidence

Branch: `feature/be-find-related-projects`. Change artifacts drafted from the Phase 1 gate verification gap.
Implementation evidence and validator results are recorded here when the tasks complete.
