---
type: Architecture
title: "CLI Interface: Testing, Package Layout, and Decisions"
description: Contract and compatibility testing, the proposed package layout, open decisions, and acceptance.
tags: [cli, interface, contracts]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-10-26T12:00:00Z }
sources:
  - id: parent
    resource: /architecture/cli-interface.md
    title: CLI Interface
---

# CLI Interface: Testing, Package Layout, and Decisions

*Sections 20–24 of [CLI Interface](/architecture/cli-interface.md).*

## 20. Testing and Compatibility

### 20.1 Contract Tests

Each public action must have tests for:

- Valid inputs.
- Missing required inputs.
- Invalid enums.
- Unknown IDs.
- Empty results.
- Pagination.
- Stale observations.
- Incomplete source coverage.
- Conflicting metadata.
- Index unavailability.
- Capability unavailable.
- Sensitive-field redaction.

### 20.2 Protocol Integration Tests

Integration tests must verify:

- Server initialization.
- Action registration.
- Schema visibility.
- Request validation.
- Structured responses.
- Error mapping.
- Standard-output protocol integrity.
- Graceful shutdown.

### 20.3 Read-Only Tests

Tests must demonstrate that query actions do not:

- Write to the local index.
- Trigger repository scanning.
- Modify repository files.
- Call external providers.

Operational actions must be tested separately to verify that their writes are limited to their explicitly documented effects.

### 20.4 Client Compatibility

Test with at least one supported client and add further clients as part of the compatibility matrix.

The implementation must verify actual support for structured content, pagination patterns, progress notifications, and cancellation before relying on those capabilities.

### 20.5 Contract Versioning

The server should expose a schema or contract version through documentation and, where appropriate, status responses.

Changes must be classified as:

- Additive and backward-compatible.
- Behavioural but compatible.
- Breaking.

Breaking changes require a documented migration path and an intentional version change.

---

## 21. Proposed Python Package Boundaries

The protocol adapter should remain thin.

```text
src/vyasa/
├── domain/
│   ├── project.py
│   ├── repository.py
│   ├── observation.py
│   ├── evidence.py
│   └── relationship.py
├── application/
│   ├── project.search.py
│   ├── project.get.py
│   ├── project.context.py
│   ├── project.related.py
│   ├── project.dependencies.py
│   ├── index.status.py
│   └── scan.run.py
├── infrastructure/
│   ├── persistence/
│   ├── scanning/
│   ├── configuration/
│   └── providers/
└── interfaces/
    └── runtime/
        ├── server.py
        ├── schemas.py
        ├── handlers.py
        └── errors.py
```

This is a proposed organization, not a mandatory final directory structure.

The essential dependency rule is that application services and domain models must not depend on protocol-specific types. action handlers translate between protocol inputs and application calls.

---

## 22. Decisions Required Before Implementation

| ID | Decision | Recommendation |
|---|---|---|
| CLI-001 | Initial transport | Line protocol on standard input and output |
| CLI-002 | Framework version | Pin a supported range after contract testing |
| CLI-003 | Structured response mechanism | Use the SDK's supported structured-content interface |
| CLI-004 | Error mapping | Stable application error codes mapped to protocol errors |
| CLI-005 | Default page size | 20, maximum 100 |
| CLI-006 | Query freshness policy | Return indexed results with explicit freshness; do not silently scan |
| CLI-007 | Refresh action availability | An explicit job the user's client starts; never started by a query; not hidden by configuration |
| CLI-008 | Cursor consistency | Deterministic ordering; document snapshot guarantees |
| CLI-009 | Local path exposure | Omit absolute paths by default |
| CLI-010 | Future registry sync action | Separate explicit operation |
| CLI-011 | Future remote discovery action | Separate explicit operation |
| CLI-012 | Contract versioning | Version schemas and preserve backward compatibility |

These are proposed defaults. Implementation should verify SDK and client capabilities rather than assuming all protocol features are universally supported.

---

## 23. Acceptance Criteria

The CLI interface is ready for Phase 1 implementation when:

1. The seven proposed actions have documented inputs, outputs, and error behaviour.
2. Query actions use the generated index and do not trigger scans implicitly.
3. Project details and context preserve evidence and uncertainty.
4. Related-project results distinguish confirmed relationships from candidates.
5. Dependency results distinguish declared dependencies from resolved internal relationships.
6. Index status reports scan coverage and freshness accurately.
7. Refresh is explicitly scoped, configurable, and limited to Vyasa-owned generated state.
8. Responses are bounded and pagination is deterministic.
9. The server does not expose secrets or unnecessary absolute paths.
10. action handlers delegate to application services.
11. Contract and integration tests validate schemas, errors, and read-only behaviour.
12. The interface supports later shared-registry and remote-provider integrations without falsely claiming that remote information was locally verified.

## 24. Governing Principle

Vyasa's CLI interface must make project knowledge easy for coding agents to discover while preserving the distinction between what a project declares, what the scanner observes, what a shared registry records, and what remains unknown.

**The backend exposes evidence-backed knowledge; it does not become the owner of that knowledge.**

---

## Proposed resolutions

These are drafts, not approvals.

| Decision | Proposed in |
|---|---|
| CLI-001 transport | [The Backend Runtime Is an AdharaSutra Application](/decisions/cli-runtime-on-adhara-sutra.md) |
| CLI-006 freshness policy | [Observation Freshness Without Query-Time I/O](/decisions/observation-freshness-without-query-time-io.md) |
| CLI-007, CLI-010, CLI-011 refresh, sync, and discovery actions | [Scans, Writes, and Integrations Are Separate Explicit Actions](/decisions/explicit-operations-are-separate-actions.md) |
| CLI-009 local path exposure | [Results Omit Local Paths by Default](/decisions/local-paths-omitted-by-default.md) |
