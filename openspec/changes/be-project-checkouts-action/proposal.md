# Change Proposal: be-project-checkouts-action

## Why

The desktop application starts coding agents in a project's folder (`ui-agent-terminal`). The backend knows each project's
checkout folders but, by design, keeps local paths out of its results: `project.get` omits them. The application needs
the folders, from the backend, without weakening that rule for the actions that agents read.

## What Changes

- **fun-05-project-checkouts** (new): the read-only action `project.checkouts` returns, for one project, its checkouts
  with `checkout_id`, `state`, and the local `path`. It exists for the desktop application and is the only action that
  returns checkout paths; `project.get`, `project.search`, `project.context` and the others stay path-free.
- The path is returned as local data and is never copied into profile context, reports, logs or events.

## 1. Problem and Motivation

### Current Situation

`query.get_project(include_paths=False)` can include `path` per checkout, but no action passes `include_paths`. The
desktop application therefore cannot know where a project lives.

### Problem

Adding `include_paths` to `project.get` would put paths in the result that coding agents and reports read. A separate
action keeps the path-free default and makes every path request explicit and auditable.

### Evidence

- `src/vyasa/application/query.py` (`include_paths`, `checkout["path"]`).
- `knowledge/decisions/local-paths-omitted-by-default.md`.
- `openspec/specs/desktop-query/spec.md` (workspace roots are already returned to the desktop application).

## 2. Desired Outcome

### Goals

- [ ] One read-only action gives the desktop application a project's active checkout folders.
- [ ] No other action returns a checkout path.

### Success Criteria

- [ ] `project.checkouts` returns every checkout's id, state and path for a known project and `PROJECT_NOT_FOUND` otherwise.
- [ ] A test fails if any other action's result contains a checkout path.

## 3. Open Questions

- Include inactive checkouts (missing, inaccessible) with their state, or only active ones? Planned: all, with the state, so the
  application can explain why nothing can start.
