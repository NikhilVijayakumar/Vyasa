# Design: be-adhara-cli-runtime

## Scope and boundaries

A new package `vyasa.adapters.runtime` builds the `Application`. Existing `application/` and `domain/` modules are not
modified. Each action handler validates its payload, calls the existing use case, and returns the existing envelope.
The argparse adapter becomes a dispatcher over the same handlers. SQLite access is registered as a service
(`app.service("index", ...)`) wrapping the existing connection factory so lifecycle and close order are managed.

## Flow and failure handling

1. `vyasa serve --persistent`: `Application.run()` handles `system.hello`, then requests sequentially.
2. `scan.run`: the handler submits a job; the job calls the existing scanner with a progress callback that calls
   `context.emit("scan.progress", ...)`; cancellation is checked between checkouts so the index keeps its last
   committed state (existing partial-results rule).
3. Failures map to protocol errors with the existing codes; unexpected exceptions become `internal` errors with
   redacted messages.

## Interfaces and data flow

Client (UI) -> protocol -> action handler -> application use case -> SQLite adapter. Human CLI -> handler (in
process) -> same use case. No handler imports another adapter.

## Quality attributes

- Security: no network listener; no new credentials; stderr diagnostics redacted by the framework.
- Compatibility: parity tests compare CLI and action output for every read operation.
- Testing: `ApplicationTestClient` for actions, `CLIContractTests` for the protocol, `adhara verify --strict` in CI.
- Dependency policy: one new runtime dependency, justified in the ADR.

## Risks

- The persistent protocol is sequential: a long scan would block other requests unless run as a job (it is).
- AdharaSutra source (0.1.0) and PyPI (1.0.1) differ; pin to the PyPI floor and run its contract tests.
