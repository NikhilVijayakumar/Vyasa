# CLI Interface — parts

Parts of [CLI Interface](/architecture/cli-interface.md).

* [Purpose, Principles, Transport, and Action Inventory](purpose-and-principles.md) - Why the interface exists, its design principles, server responsibilities, transport, and the action list.
* [Shared Response Conventions](response-conventions.md) - The response envelope, identifiers, missing values, evidence objects, observation status, and freshness.
* [Search and Project Details Actions](search-and-details.md) - Contracts for project.search and project.get.
* [Project Context and Related Projects Actions](context-and-related.md) - Contracts for project.context and project.related.
* [Dependencies, Index Status, and Refresh Actions](dependencies-status-refresh.md) - Contracts for project.dependencies, index.status, and the optional scan.run.
* [Errors, Pagination, and Security](errors-pagination-security.md) - Error codes and shape, validation, pagination, response limits, and the interface security rules.
* [Later Phases and Client Configuration](phases-and-client-config.md) - How Sheets and remote operations attach later, and how clients launch the server.
* [Testing, Package Layout, and Decisions](testing-and-decisions.md) - Contract and compatibility testing, the proposed package layout, open decisions, and acceptance.
