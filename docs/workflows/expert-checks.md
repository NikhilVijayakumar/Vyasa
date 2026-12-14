# Specialist checks and tools

Status: proposal. Only the items marked "Yes" or "Part" exist.

## 1. Three layers of verification

```mermaid
flowchart LR
  R[1. Framework checks: code shipped with the framework] --> G[2. Graph analysis by Vyasa] --> E[3. Specialist judgement and extra checks]
  E -->|recurring finding| N[New framework rule] --> R
```

1. **Framework checks.** Each framework ships rules and checker code in its repository. Same input, same result.
2. **Graph analysis.** Vyasa builds one graph per repository: folders, files, imports, components, tokens, strings, routes, dependencies, documents.
3. **Specialist judgement.** Reads the two reports, looks at what code cannot decide, and may run further checks. What recurs becomes a rule.

A check reports `pass`, `fail`, `needs review` or `not checked`, with file and line. `not checked` is never shown as a pass. These are the statuses `adhara verify` already uses.

## 2. What each specialist uses

| Aspect | Code checks | Graph questions | Specialist judges | Exists |
|---|---|---|---|---|
| CLI architecture | `adhara verify` structure and layer rules | Cycles, imports against layer direction | Are boundaries sensible | Yes (framework) |
| Connectors and state | `adhara verify` connector, job, state rules | Modules bypassing connectors | Unresolved cases | Yes (framework) |
| Command contract | Protocol contract tests | Actions without tests | Is the interface usable | Part |
| Agent configuration | Schema of agent and task YAML | Unused or duplicate agents, tasks, tools | Are roles distinct | No |
| Prompt and persona | Required fields, size | Skills and tools referenced but missing | Clarity, conflicts | Part (self-reports) |
| React architecture | Views must not call services | Import direction between repository, view model, view | Is state in the right place | No |
| Electron and bridge | No Node or Electron in renderer | IPC channels without a handler or caller | Is the surface minimal | Part (node imports) |
| Components | Imports from MUI instead of Prati | Components duplicated in apps, unused ones | Used as intended | Part (MUI imports) |
| Theming and color | No literal colors; token pairs in both themes; contrast ratio | Tokens without use, screens bypassing tokens | Color harmony, meaning | Part (literal hex) |
| Spacing and layout | No literal pixel values | Spacing values outside the scale | Alignment, placement | No |
| Localization | Matching keys, no literal text | Unused and missing keys | Translation quality, fit | Part (keys) |
| Navigation | Every route reachable | Depth from home, dead ends, orphans | Ease of use | No |
| Aesthetics and premium look | Screenshot capture in both themes and all languages | Inconsistent shells | Hierarchy, polish | No |
| Folder structure and naming | Layout and naming rules per framework | Misplaced files, clusters that cross folders | Do names say what things are | No |
| Security | Dependency advisories, secrets, dangerous calls | Paths from untrusted input to commands or files | Exploitability and priority | Part (`adhara verify`, scanners as skills) |
| Documentation | Required documents, links, front matter | Code without a document, documents without code | Can an AI employee act on it | No |
| Performance | Budgets: start time, bundle size, memory, tokens | Heavy import chains | Which cost matters | No |
| Accessibility | Automated roles, focus and contrast checks | Screens without keyboard paths | Real usability | No |
| Tools and skills | Declared tools and skills exist | Unused or missing ones | Least privilege | No |
| Benchmark and cost | Output contract pass rate, tokens per model | Tasks that repeat failures | Is quality enough for the cost | Part (run logs) |

## 3. Documents an AI employee can read

1. OKF front matter: type, title, description, tags.
2. One subject per file, short, with a stable path.
3. An index per folder saying what each file answers.
4. Headings state facts; rules are numbered and checkable.
5. Diagrams as text (Mermaid); behaviour as Gherkin.
6. Links to the code path each rule governs, checked by code.

## 4. What a framework must provide

- `conformance/rules.json`, or an architecture profile for AdharaSutra.
- Checker code for rules that a pattern cannot express.
- A list of aspects and, for each, what "intended use" means, with one good and one bad example.
- A version, so an app is checked against the version it uses.

## 5. Build order

1. Write "intended use" per aspect for the four frameworks. Everything else depends on it.
2. Add import and file graph analysis to Vyasa (Chakra already uses NetworkX).
3. Run `adhara verify` from `vyasa conform`.
4. Rules in this order: Astra layers and Electron, Prati tokens and localization, Amsha configuration.
5. Screenshot checks for theme, language and contrast.

## 6. Five layers of verification

1. Static framework rules. 2. Graph analysis ([graph-catalog.md](graph-catalog.md)). 3. **Running behaviour and tests.** 4. Visual and specialist judgement. 5. Independent acceptance and regression. This replaces the three layers in section 1: static analysis alone does not show that an app works.

## 7. Checks that were missing

| Aspect | Also check |
|---|---|
| Python | Typing, exceptions, concurrency, cleanup |
| CLI | Backward compatibility, cancellation, timeouts, repeat safety |
| SQLite | Transactions, migration, rollback, integrity |
| Amsha | Output schema, context overflow, tool failure, invented content, retries |
| React | State consistency, races, loading and error states |
| Electron | Packaging, lifecycle, IPC validation, shutdown and recovery |
| Prati | Responsive layout, keyboard, visual regression |
| Integration | Contract versions, partial failure, error propagation |
| Documentation | Stale examples, broken references, contradictions |
| Testing | Coverage gaps, edge cases, tests that cannot fail |
| Release | Reproducible build, install, upgrade, uninstall |
| Performance | Budgets per stack, measured |

## 8. Rule format

Each rule carries: id, framework, title, aspect, severity, version it starts in, check type (pattern, graph, checker, judgement), files it applies to, document, remediation, whether exceptions are allowed and who approves. The rule set also tracks false positives and has tests for its checkers. `conformance/rules.json` today has only id, title, severity, kind and recommendation.

## 9. Choosing specialists

Changed files alone are not enough: a Python command change can break Electron. Use changed symbols, what depends on them, public contracts, framework versions, past failures, data sensitivity and risk.
