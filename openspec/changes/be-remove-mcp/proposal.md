# Change Proposal: be-remove-mcp

## Why

The product direction is a CLI the desktop UI calls directly (`be-adhara-cli-runtime`). MCP served coding agents, which
are no longer a target consumer, and costs an SDK dependency, a second adapter, a pinned tool snapshot and two review
skills.

## What Changes

- Remove `src/vyasa/adapters/mcp/`, the `vyasa-mcp` script and the `mcp` optional extra from `pyproject.toml`.
- Remove the MCP tool snapshot and MCP tests; port tool-specific behavior to CLI actions (listed in the
  `be-adhara-cli-runtime` contract: `profile.guide`, `report.template`, `project.report`, `project.related`).
- **mcp-server** capability: remove the transport requirements; modify the guide, template and report requirements to
  describe CLI actions. Rename the capability at archive time (for example `fun-NN-agent-guides`).
- **profile-context**, **project-dependencies**: MCP wording becomes CLI wording (done in the slices below).
- Remove skills `mcp-contract-review` and `mcp-server-review`; keep `api-contract-testing` and `data-ownership-review`.
- Knowledge: retire `architecture/mcp-interface*`, `decisions/stdio-only-mcp-transport`, `technologies/mcp-protocol`;
  update indexes, glossary and cross references. The product vision no longer promises MCP.
- Depends on `be-adhara-cli-runtime`: actions must exist before the adapter is deleted.

## 1. Problem and Motivation

### Current Situation

Two adapters expose the backend. The MCP tool contract is pinned by a snapshot and guarded by dedicated skills.

### Problem

Maintaining a protocol nobody consumes slows every backend change and splits the contract.

### Evidence

- `src/vyasa/adapters/mcp/server.py` (9 tools), `pyproject.toml` (`mcp` extra, `vyasa-mcp`), `openspec/specs/mcp-server`.
- The in-flight change `be-find-related-projects` adds another MCP tool.

## 2. Desired Outcome

### Goals

- [ ] No MCP code, dependency, build output or documentation remains except history in archived changes.
- [ ] Every behavior formerly reachable through MCP is reachable through a CLI action with equal results.

### Success Criteria

- [ ] A case-insensitive search for `mcp` over `src/`, `pyproject.toml`, `scripts/`, `skills/` and `knowledge/` finds nothing outside the decision record of this removal.
- [ ] Every former tool test exists as an action test.

## 3. Open Questions

- Decided (owner): `be-find-related-projects` is retargeted to the CLI action `project.related`; no MCP tool is added.
- The developer's own agent MCP servers (comfy-mcp, amsha-mcp) are unrelated; only Vyasa's server is removed.
