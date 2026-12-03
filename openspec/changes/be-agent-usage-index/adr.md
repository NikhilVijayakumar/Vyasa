# Architecture Decision: be-agent-usage-index

Status: Proposed. No new durable ADR is needed: the change adds a read-only ingest and an index table inside the existing layers (adapter reads, application orchestrates, SQLite stores) and follows the untrusted-content and local-first concepts. The one lasting rule — usage is machine-local and approximate — is captured in `knowledge/concepts/agent-token-usage.md`.
