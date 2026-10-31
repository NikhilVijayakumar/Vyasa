# API and data contract

CLI `project set-activity --project ID --activity active|inactive` writes an explicit local designation and returns the standard JSON envelope. Unknown IDs and invalid values produce structured errors without changes. `query search --activity active|inactive|unknown` filters before pagination and returns `activity` for each result. Project detail also returns `activity`. An absent designation is unknown. Existing availability `state` is unchanged. Capabilities advertise the operations so older deployments remain usable.

CLI `workspace add --root PATH` accepts an absolute accessible directory, rejects duplicates and overlapping roots, and preserves valid existing configuration. It returns the standard envelope. Configuration errors and write failures do not replace the existing configuration. Local paths are confined to desktop CLI and are not added to MCP responses. Existing `workspace set-name` remains unchanged.

A forward SQLite migration stores a nullable activity value constrained to active or inactive. A scan never writes it. Existing databases migrate without assigning a value; the index migration backup policy applies. Queries continue to be read-only. Explicit edits fail for absent projects or unavailable indexes.

Inventory CLI search accepts `--sort name|workspace|technology|workspace-technology`. The default remains name. The cursor is bound to the requested ordering, incorporates its ordering keys and name and ID tie breakers, and is rejected if used with a different order. Root sort keys are local CLI data and are not exposed to MCP search. Missing keys sort last; multiple values choose the lexical minimum. All filters apply before ordering and pagination.
