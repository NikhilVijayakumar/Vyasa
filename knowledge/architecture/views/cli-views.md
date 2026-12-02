---
type: Architecture
title: "CLI Views"
description: Components of the protocol adapter, and the success and failure paths of one action call.
tags: [c4, cli, sequence, errors]
status: draft
generated: { by: claude-code/sonnet-5.5, at: 2026-10-26T12:00:00Z }
sources:
  - id: cli
    resource: /architecture/cli-interface.md
    title: CLI Interface
  - id: err
    resource: /architecture/cli-interface/errors-pagination-security.md
    title: Errors, Pagination, and Security

---

# Question

What is inside the protocol adapter, and what exactly happens to a action call that succeeds and one that fails?

# Components of the adapter

```mermaid
C4Component
  title protocol adapter components
  Container_Boundary(adapter, "Protocol Adapter") {
    Component(actions, "Action handlers", "SDK registrations", "One thin handler per action")
    Component(valid, "Input validation", "Typed models", "Schemas, bounds, no unknown fields")
    Component(build, "Response builder", "Application", "Envelope, evidence, freshness, pagination")
    Component(errmap, "Error mapper", "Application", "Stable error codes, no internals")
  }
  Container(query, "Project Query Services", "Python", "Application services")
  ContainerDb(db, "Project index", "SQLite, read-only")
  System_Ext(client, "client")
  Rel(client, actions, "actions/list, actions/call over stdio")
  Rel(actions, valid, "Validates arguments")
  Rel(actions, query, "Calls with validated input")
  Rel(query, db, "Reads")
  Rel(query, build, "Results")
  Rel(actions, errmap, "Failures")
  Rel(build, client, "Structured result")
  Rel(errmap, client, "Structured error")
```

# A successful call

```mermaid
sequenceDiagram
  autonumber
  participant C as client
  participant T as Action handler
  participant V as Validation
  participant Q as Query service
  participant D as Index (read-only)
  C->>T: actions/call project.search
  T->>V: validate arguments
  V-->>T: typed request
  T->>Q: search
  Q->>D: indexed read
  D-->>Q: rows with evidence
  Q-->>T: results, freshness, next cursor
  T-->>C: structured response with schema version
```

# A failed call

```mermaid
sequenceDiagram
  autonumber
  participant C as client
  participant T as Action handler
  participant V as Validation
  participant Q as Query service
  participant E as Error mapper
  C->>T: actions/call project.get
  T->>V: validate arguments
  alt invalid argument
    V-->>E: INVALID_ARGUMENT
  else valid
    T->>Q: fetch
    alt unknown project
      Q-->>E: NOT_FOUND
    else index cannot be read
      Q-->>E: INDEX_UNAVAILABLE
    else unexpected failure
      Q-->>E: INTERNAL_ERROR (details logged, not returned)
    end
  end
  E-->>C: structured error with stable code
```

# What the views fix

- Validation happens before any service or storage call; unknown arguments and path-like values are rejected there.
- Query services and the database connection are read-only, so a action cannot change repositories or maintained metadata.
- Errors leave the adapter only through the mapper, which strips internals, secrets, and unnecessary absolute paths.
- Log output goes to stderr or files; standard output carries protocol messages only.

# Related

- [CLI Interface](/architecture/cli-interface.md)
- [C4 System Views](/architecture/c4-system-views.md)
