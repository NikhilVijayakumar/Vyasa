# Design

Keep human activity in a dedicated nullable project column, separate from observed availability and profile lifecycle. Filter in SQL before ordering and cursor pagination. Open the existing index for explicit mutations and never create an empty index as a side effect. Validate all command input at the CLI boundary and use parameter binding. Advertise capability versions to desktop clients.

Workspace roots live in local TOML configuration. Preserve existing contents and settings during edits, validate the complete candidate configuration before atomically replacing it, and refuse malformed or unsupported files rather than rewriting them. Reject inaccessible, nested, and duplicate roots. Return errors without exposing unrelated paths.

The desktop uses both filters together, provides an activity action, a root picker and rename action, and a paginated inventory with status labels and empty/error/loading states. Older backend versions show unavailable actions instead of pretending edits succeeded.

Knowledge: `knowledge/concepts/local-repository-activity.md`, `knowledge/concepts/workspace-names.md`, `knowledge/concepts/field-ownership.md`.

Sorting uses indexed checkout roots and technologies from latest active checkout observations, not filesystem access. Each project sorts by the first lexical value for each requested dimension, with missing values last. Cursor keys include the selected ordering plus name and stable identity. Sorting is exposed only through the local desktop CLI, not the shared MCP interface, because workspace roots are local.
