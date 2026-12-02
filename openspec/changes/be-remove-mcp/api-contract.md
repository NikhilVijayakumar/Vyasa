# Interface and Data Contract: be-remove-mcp

Status: Draft.

## Removed interface

The MCP tools served by `vyasa-mcp`: `search_projects`, `get_project`, `get_index_status`, `get_profile_guide`,
`get_report_template`, `get_project_report`, `get_project_dependencies`, `get_profile_context`, and
`find_related_projects` if the in-flight change lands first.

## Replacement mapping

| MCP tool | CLI action |
|---|---|
| `search_projects` | `project.search` |
| `get_project` | `project.get` |
| `get_index_status` | `index.status` |
| `get_profile_guide` | `profile.guide` |
| `get_report_template` | `report.template` |
| `get_project_report` | `project.report` |
| `get_project_dependencies` | `project.dependencies` |
| `get_profile_context` | `project.context` |
| `find_related_projects` | `project.related` |

Payloads and results are unchanged. There is no data model or migration change. Consumers of `vyasa-mcp` must switch
to the CLI; no compatibility shim is provided.
