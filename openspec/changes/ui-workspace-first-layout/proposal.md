## Why

The window has four menu entries, but Workspaces, Technologies and Repository analysis are the same screen with a
different title and help line; a new user cannot tell what each is for, and the real work (open a project, start a
coding agent in it) has no place. The backend also showed the example workspaces (`D:/Projects`, `~/work`) because the
build seeded them. The owner asked for a layout that says what it does.

## What Changes

- **workspace-first-navigation** (new): the side menu becomes **Apps**, **Workspaces**, **Work**, **Analysis** (with the sub-menu
  Technologies, Spec-driven and Token usage) and **Settings**.
  - **Workspaces**: add a workspace folder, see the list (name, folder, accessible or missing, project count), rename,
    scan one or all. Selecting one shows its projects.
  - **Apps**: register programs (name, folder, executable) and start them; each opens in a tab in Work.
  - **Work**: the terminal room only. One labelled tab per running coding agent ("project / agent") or app ("app name"). No search or add.
  - A project is selected in a workspace; choosing a coding agent there starts it and moves to Work.
  - **Analysis**: Technologies (projects by technology), Spec-driven (projects with OpenSpec and OKF markers, from the
    existing `marker` filter), Token usage (shown as not available until a backend source exists).
  - **Settings**: backend connection (done) and the registered programs later.
- The build no longer seeds `config.toml` (done in `scripts/build.py`).

## Dependencies

`ui-agent-terminal` (the terminal in Work), `be-project-checkouts-action` (the folder it opens in).

## Open Questions

- Token usage has no backend data. Planned: the entry exists and says it is not available; its data is a separate backend change.
- Spec-driven uses the `marker` filter with the marker keys the backend defines; the exact list of marker keys is read from `project.search` capabilities when implemented.
