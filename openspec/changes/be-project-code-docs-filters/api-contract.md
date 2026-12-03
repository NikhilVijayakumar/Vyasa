# Interface and Data Contract: be-project-code-docs-filters

Status: Draft. No schema migration.

## Action

`project.search` gains two optional fields: `has_code` (boolean) and `has_documentation` (boolean). Existing fields and results are unchanged.

## Semantics

Over the active checkouts of a project, using the latest observation of each: `has_code: true` means `code_files > 0`, `false` means `code_files = 0`;
`has_documentation` uses `documentation_files`. The observation must be `complete` and the count not null. A project matches when any active checkout does
(the rule `documentation_only` already follows).

## Errors

`INVALID_INPUT` when a value is not a boolean.

## Compatibility

Additive: an unknown field was already rejected, a new one is now accepted.
