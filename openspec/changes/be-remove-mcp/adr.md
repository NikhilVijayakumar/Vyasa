# Architecture Decision: be-remove-mcp

Status: Proposed. Recorded as the knowledge decision `knowledge/decisions/mcp-removed-cli-is-the-interface.md`
(created in task 1.2). It supersedes `stdio-only-mcp-transport`, which is marked `deprecated`, not deleted.

Decision: Vyasa exposes no MCP server. Alternatives: keep MCP as an optional adapter (rejected: owner decision, cost
without a consumer); keep it frozen (rejected: dead code diverges). Consequence: coding agents use the CLI like any
other client.
