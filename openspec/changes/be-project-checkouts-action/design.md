# Design: be-project-checkouts-action

## Scope and boundaries

One new function in the query layer (`get_project_checkouts`) that reads the `checkouts` table for a project, and one
runtime action registered in `vyasa.adapters.runtime.app`. `get_project`'s `include_paths` parameter is untouched and stays
unused by actions.

## Flow and failure handling

Validate the identifier (`INVALID_INPUT`), confirm the project exists (`PROJECT_NOT_FOUND`), read its checkouts ordered by
id, return them in the shared envelope. A project with no checkouts returns an empty list, not an error.

## Quality attributes

- Security: the path leaves the backend only through this action, and a test asserts that no other action's result contains a
  stored path (a sentinel path in the fixture, searched for in every action's JSON).
- Compatibility: additive.
- Testing: a parity-style test through `ApplicationTestClient`, validation tests, and the path-free test over all actions.
