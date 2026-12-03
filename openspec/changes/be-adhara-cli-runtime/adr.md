# Architecture Decision: be-adhara-cli-runtime

Status: Proposed. A new durable decision is warranted and is recorded as the knowledge concept
`knowledge/decisions/cli-runtime-on-adhara-sutra.md` (created first, per knowledge-first, in task 1.2).

## Decision

The backend runtime is an AdharaSutra `Application`. It is the single place where operations are defined; the human
CLI and the desktop UI are adapters. This replaces the earlier `be-mcp-server` direction (MCP as the agent interface).

## Alternatives

- Keep argparse + ad hoc JSON and have the UI spawn one process per call: no sessions, progress or cancellation.
- Hand-written JSON-RPC: reimplements protocol, errors, jobs and redaction the framework already tests.
- Keep MCP as the UI transport: heavier SDK dependency, tool-shaped rather than app-shaped, and agents are not the
  UI's consumer (see `be-remove-mcp`).

## Trade-offs and consequences

- First runtime dependency, on a framework the owner maintains; needs pinning and its contract tests.
- One implementation, two thin adapters; parity tests are mandatory.
- The architecture rules (`adhara verify`) become a CI gate and constrain future adapter code.
