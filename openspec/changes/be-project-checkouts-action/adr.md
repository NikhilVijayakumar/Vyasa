# Architecture Decision: be-project-checkouts-action

Status: Proposed. No new durable architecture decision is needed: the change applies
`knowledge/decisions/local-paths-omitted-by-default.md` by keeping paths out of every action but one, named for what it
returns. If more actions ever need paths, that is a new decision about who may read local paths.
