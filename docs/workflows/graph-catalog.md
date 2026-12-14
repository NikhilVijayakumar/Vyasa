# Graph analysis catalog

Status: proposal. Sources: [graph-analysis.md](graph-analysis.md), [review.md](review.md), and a reading of Chakra's `graph.py` and `graph_analysis.py`.

## 1. What exists and what does not

| | Exists today | Missing |
|---|---|---|
| Graph data | Tasks, outputs, stories, employees, workflow steps and their relations, derived from studio tables; which rows become nodes is `policy` data | Source code: files, symbols, imports, components, tokens, strings, routes |
| Store | `graph_node`, `graph_edge` (relation type per edge) | Edge attributes, snapshots per commit |
| NetworkX metrics | Longest path, cycles, isolated, sources, sinks, most connected, bottlenecks, components, communities, role mismatch | Impact (ancestors, descendants), strongly connected components, topological generations, weighted critical path |
| Vyasa | Project index with frameworks and dependencies | Any graph or NetworkX use |

First slice built in Vyasa (`vyasa graph`, `vyasa conform`): a file-level import graph for Python and TypeScript, run-time import cycles, most depended-on files, change impact, and two rule kinds (`forbid-import`, `no-cycles`). Not yet: symbols, components, tokens, strings, routes, snapshots, `adhara verify`.

So: **reuse** the store and metric runner; **build** a code extractor (Python `ast`; TypeScript compiler API), the new edge types and snapshots. No new graph database. No other graph library unless measurement shows a need.

## 2. Edge types

`IMPORTS`, `CALLS`, `IMPLEMENTS`, `DEPENDS_ON`, `USES_COMPONENT`, `USES_TOKEN`, `USES_TRANSLATION`, `VIOLATES_RULE`, `VERIFIED_BY`, `DOCUMENTED_BY`, `OWNED_BY`, `PRODUCED_BY`, `AFFECTS`.

Each analysis runs on a filtered view of the types it needs, never on all edges together.

## 3. Six views of the one graph

Repository, architecture, framework (who uses which rule, component, version), knowledge (documents that govern code), execution (stories and tasks behind a change), quality (findings and tests per module).

## 4. Analyses

Priority: 1 core, 2 framework-specific, 3 employee efficiency, 4 planning, 5 trends.

| Tool | Question | Needs | Method | Specialist | Workflows | P | Limits |
|---|---|---|---|---|---|---|---|
| `analyse_change_impact` | What could this change break? | imports, calls, uses | ancestors | Architect | F1, A0, A8 | 1 | Dynamic calls are invisible |
| `detect_circular_dependencies` | What depends on itself? | imports | strongly connected components | CLI and React architecture | A7 | 1 | Type-only imports |
| `check_layer_boundaries` | Does code cross a forbidden layer? | imports, layer of each file | edge filter | Framework specialist | A1 to A4, A7 | 1 | Reuse `adhara verify` for Python |
| `compare_graph_snapshots` | Did architecture get worse? | two snapshots | difference of edges and violations | Conformance Auditor | F1, A1 to A4, A8 | 1 | Needs a baseline |
| `find_unused_components` | What is never reached? | routes, imports | reachability | Component | A7, A12 | 2 | Lazy loading looks unused |
| `analyse_navigation` | Unreachable or deep screens? | routes | shortest paths | Navigation | A1, A2 | 2 | Says nothing about ease of use |
| `find_missing_translations` | Missing or unused keys? | uses translation | set difference | Localization | A1, A2, A7 | 2 | Built keys need a list |
| `analyse_module_coupling` | Where is coupling high? | imports | fan in, fan out, betweenness | Technology Expert | E1, A12 | 2 | Shared services are central by design |
| `analyse_security_paths` | Can untrusted input reach a command or file? | calls, marked sources and sinks | paths | Security | F2 | 2 | A modelled path is not proof |
| `find_affected_specialists` | Who must look? | impact, aspect map | impact then map | Leads | all | 3 | Also use contracts, risk, past failures |
| `find_missing_tests` | What changed with no test? | verified by | relation query | QA | A1 to A4 | 3 | A link is not good coverage |
| `find_documentation_gaps` | What has no document? | documented by | relation query | Documentation | F5, E6 | 3 | A link is not an accurate document |
| `retrieve_task_context` | What must this employee read? | all views | subgraph, plus keyword search | every employee | all | 3 | Structural, not semantic |
| `find_parallel_tasks` | What can run now? | depends on | topological generations | Scrum Master | A0 | 4 | GPU and approval limits are separate |
| `calculate_critical_path` | What holds up the story? | depends on, token weight | weighted longest path | Scrum Master | A0 | 4 | Weights come from history; unknown is not zero |

Every tool returns the same structure for every harness: finding, evidence (file and line or node ids), severity, affected nodes, rule, suggested specialist.

## 5. Report

Per repository: nodes, relations, cycles, boundary violations, highest-impact components, documentation and contract-test links. A high number is a question for a specialist, not a verdict.
