# Architecture Decision: be-repo-analysis-facts

Status: Proposed. The durable rules are recorded as a concept: `knowledge/concepts/repository-analysis-facts.md` (flat three-valued facts; Git activity read from files, never by running Git). No separate ADR is needed: the change adds one detector, one marker and one read-only action inside the existing layers, using the pattern of `git_config.read_remote` and `search_projects`.
