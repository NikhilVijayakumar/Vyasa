# Knowledge Update Log

## 2026-12-09
* **Creation**: Added the draft decision [A Local Workforce Layer Is Phase 4, Native to Vyasa](/decisions/local-workforce-phase.md) and the concept [Local Project Workforce](/concepts/local-workforce.md).
* **Creation**: Added [Phase 4: Local Project Workforce](/product/scope-and-roadmap/phase-4.md) to the roadmap and updated the [Product Vision](/product/vision.md) from three phases to four, clarifying that the workforce does not replace general-purpose project management.

## 2026-12-03
* **Creation**: Added the draft decision [Scans, Writes, and Integrations Are Separate Explicit Actions](/decisions/explicit-operations-are-separate-actions.md); it supersedes [Refresh and Integration Tools Are Disabled by Default](/decisions/explicit-tools-disabled-by-default.md), which is deprecated because the refresh is an always-available explicit job.
* **Creation**: Added the draft decisions [The Backend Runtime Is an AdharaSutra Application](/decisions/cli-runtime-on-adhara-sutra.md) and [Vyasa Exposes No MCP Server; the Command Line Is the Interface](/decisions/mcp-removed-cli-is-the-interface.md), and the technology concept [AdharaSutra and its Line Protocol](/technologies/adhara-sutra.md).
* **Update**: [stdio-Only MCP Transport](/decisions/stdio-only-mcp-transport.md) is deprecated and superseded by the runtime decision.
* **Update**: The interface architecture is now [CLI Interface](/architecture/cli-interface.md), formerly the MCP interface: actions replace tools, the transport is the line protocol, and a refresh is a managed job with progress and cooperative cancellation. Related views, security, synchronization, remote-repository and system-architecture concepts were reworded to match, and the MCP-titled path decision was renamed [Results Omit Local Paths by Default](/decisions/local-paths-omitted-by-default.md).

## 2026-10-31
* **Update**: [MCP Interface: Project Context and Related Projects Tools](/architecture/mcp-interface/context-and-related.md) records the shipped v1 `find_related_projects` surface: declared relationships only, alias-then-name resolution, unresolved reporting, and the deferred candidate filters.

## 2026-10-29
* **Update**: [Frameworks Come From Strictly Read Root Manifests With Scoped Dependencies and Honest States](/decisions/framework-detection-from-manifests.md) now states that one dependency row is kept per name and scope, so a package declared twice in one scope is stored once.

## 2026-10-28
* **Creation**: Added the draft decision [A Dependency Is Internal Only When Its Name Equals a Package Another Indexed Project Declares in the Same Ecosystem](/decisions/internal-dependencies-by-declared-package-name.md).
* **Creation**: Added the draft decisions [Profile Schema Version 2 Declares the Project in Depth as Nested Tables](/decisions/profile-schema-v2-full-template.md) and [Coding Agents Get Observed Facts and Differences as Context and Write the Profile Themselves](/decisions/profile-context-for-agents.md).
* **Creation**: Added the draft decision [Frameworks Come From Strictly Read Root Manifests With Scoped Dependencies and Honest States](/decisions/framework-detection-from-manifests.md).
* **Update**: [Project Markers Are Presence-Only With Three States and Capped Relative Paths](/decisions/project-marker-observations.md) accepted (status stable) after implementation and verification.

## 2026-10-27
* **Creation**: Added the draft decision [Project Markers Are Presence-Only With Three States and Capped Relative Paths](/decisions/project-marker-observations.md).
* **Update**: [One Walk Per Checkout Feeds Counts and Languages on One Observation](/decisions/checkout-walk-observation.md) accepted (status stable) after implementation and verification.
* **Creation**: Added the draft decision [One Walk Per Checkout Feeds Counts and Languages on One Observation](/decisions/checkout-walk-observation.md).
* **Update**: [Language Evidence Has Two Statuses and a Fixed Table](/decisions/language-evidence-statuses.md) and [Language Observations Are Stored by the Scan and Filtered, Never Merged](/decisions/language-observations-in-index.md) accepted (status stable) after implementation and verification.
* **Creation**: Added the draft decision [Language Observations Are Stored by the Scan and Filtered, Never Merged](/decisions/language-observations-in-index.md).
* **Creation**: Added the draft decision [Language Evidence Has Two Statuses and a Fixed Table](/decisions/language-evidence-statuses.md).
* **Update**: [Knowledge Profile Enforces Sections and Supersession](/decisions/knowledge-profile-section-rules.md) accepted (status stable) after review; the bundle already satisfies every rule.
* **Update**: [Canonical Profile and Draft Handling](/decisions/canonical-profile-and-draft.md) is supported by a generated guide and JSON Schema that an agent reads over MCP before writing the profile.
* **Update**: [Canonical Profile and Draft Handling](/decisions/canonical-profile-and-draft.md) now uses TOML (`.vyasa/project-profile.toml`) and says an agent or maintainer writes the profile once while Vyasa only reads it.
* **Update**: [Stored Identity With Aliases](/decisions/stored-identity-with-aliases.md) no longer uses a root-commit identity: a repository with no usable remote is a local project matched by path.
* **Creation**: Added the draft decision [Review Decisions Stay Local](/decisions/review-decisions-stay-local.md).
* **Update**: [Stored Identity With Aliases](/decisions/stored-identity-with-aliases.md) now covers the ambiguous status and the review flags for conflicts and duplicate checkouts.
* **Update**: [Stored Identity With Aliases](/decisions/stored-identity-with-aliases.md) now states how checkouts, project state, conflicts, and the no-remote fallback work.
* **Update**: [Index Lifecycle States and Single Writer](/decisions/index-lifecycle-and-single-writer.md) now says absence is only inferred when the whole tree was seen (no depth, link, or Git-link skips).
* **Creation**: Added the draft decision [Index Lifecycle States and Single Writer](/decisions/index-lifecycle-and-single-writer.md).
* **Creation**: Added the draft decision [Git Remote Provider Labels](/decisions/git-remote-provider-labels.md); the Git Detector (§9.2) now states how the provider is derived.
* **Creation**: Added the draft decision [Repository-Provided Ignore File](/decisions/repository-ignore-file.md).
* **Creation**: Added the draft decision [Repository Recognition and Discovery Run Status](/decisions/repository-recognition-and-run-status.md).
* **Creation**: Added the draft decision [Configuration File Format and Location](/decisions/configuration-file-format-and-location.md).
* **Creation**: Added the draft decision [File Composition Data and Limits](/decisions/file-composition-data-and-limits.md); the File Composition Detector (§9.13) now cites its entry cap.
* **Creation**: Added the File Composition Detector (§9.13) to the [Metadata Detector Inventory](/architecture/scanning-and-evidence/detector-inventory.md).
* **Creation**: Added the [Writing Knowledge](/practices/writing-knowledge.md) practice and the draft decision [Knowledge Profile Enforces Sections and Supersession](/decisions/knowledge-profile-section-rules.md).

## 2026-10-26
* **Creation**: Added [Views](/architecture/views/) (deployment, scan pipeline, data model, MCP, storage, synchronization, remote discovery, security) with C4, sequence, state, and decision diagrams.
* **Creation**: Added the [Glossary](/concepts/glossary.md) and five principle concepts: [Deterministic Extraction](/concepts/deterministic-extraction.md), [Freshness and Staleness](/concepts/freshness-and-staleness.md), [Untrusted Content](/concepts/untrusted-content.md), [Explicit Operations](/concepts/explicit-operations.md), [Local-First Operation](/concepts/local-first.md).
* **Creation**: Added six [technology](/technologies/) notes, five [practices](/practices/), four [runbooks](/runbooks/), and eighteen draft [decisions](/decisions/).
* **Fix**: One run-status vocabulary across the [Data Model](/architecture/data-model.md), [Local Storage](/architecture/local-storage.md), and [Synchronization](/architecture/synchronization.md); the refresh tool default in [MCP Interface](/architecture/mcp-interface.md) now reads disabled unless enabled.
* **Split**: Nine large concepts became overviews with parts ([System Architecture](/architecture/system-architecture.md), [Data Model](/architecture/data-model.md), [Scanning and Evidence](/architecture/scanning-and-evidence.md), [MCP Interface](/architecture/mcp-interface.md), [Local Storage](/architecture/local-storage.md), [Synchronization](/architecture/synchronization.md), [Remote Repositories](/architecture/remote-repositories.md), [Security and Privacy](/architecture/security-and-privacy.md), [Scope and Roadmap](/product/scope-and-roadmap.md)); no content removed. The profile now caps a concept at 400 lines.
* **Creation**: Added [C4 System Views](/architecture/c4-system-views.md), [Project Identity](/concepts/project-identity.md), and [Field Ownership](/concepts/field-ownership.md).
* **Split**: Phase acceptance criteria moved out of [Scope and Roadmap](/product/scope-and-roadmap.md) into the requirements.
* **Migration**: Moved product vision and roadmap from `docs/` into [Product](/product/).
* **Split**: [Security and Privacy](/architecture/security-and-privacy.md) now holds only the security model; normative controls moved out of the bundle.
* **Creation**: Added [Open Knowledge Format (OKF)](/technologies/okf.md); OKF detection rules defined in [Scanning and Evidence](/architecture/scanning-and-evidence.md) §9.11.
* **Initialization**: Created the bundle, its profile, and section indexes.
* **Migration**: Moved the architecture documents from `docs/architecture/` into [Architecture](/architecture/) as draft concepts.
* **Creation**: Added [Evidence and Provenance](/concepts/evidence-and-provenance.md) and [Vertical Slices](/practices/vertical-slices.md).

* **Creation (2026-10-30):** Added [Workspace Names](/concepts/workspace-names.md), human-managed local metadata for configured roots.
* **Creation (2026-10-30):** Added [Project-Scoped Scans Preserve Workspace Freshness](/decisions/project-scoped-scan-freshness.md) as a draft decision.

* **Creation**: [Local Repository Activity](/concepts/local-repository-activity.md) distinguishes local user annotations from scan and profile state.

* **Creation (2026-12-03):** Added [Agent Token Usage](/concepts/agent-token-usage.md), machine-local agent token and cost attribution.

* **Creation (2026-12-03):** Added [Repository Analysis Facts](/concepts/repository-analysis-facts.md), the flat per-project facts behind workspace health analysis.

* **Creation (2026-12-03):** Added [Workspace Rules](/concepts/workspace-rules.md), per-workspace agent-judged rules with approval.

* **Creation (2026-12-09):** Added [Local Project Workforce](/concepts/local-workforce.md), [A Local Workforce Layer Is Phase 4, Native to Vyasa](/decisions/local-workforce-phase.md), and [Phase 4](/product/scope-and-roadmap/phase-4.md).
* **Creation (2026-12-09):** Added [Workforce Definitions Belong to One Workspace](/decisions/workforce-definitions-per-workspace.md) and [Workforce Identifiers Are Readable and Never Reused](/decisions/workforce-identifiers-stable.md).
* **Creation (2026-12-09):** Added [Planning Blocks on a Missing Employee, Never Guesses](/decisions/workforce-planning-blocks-on-missing-employees.md) and [Starting a Workforce Project Is Idempotent](/decisions/workforce-starts-are-idempotent.md).
* **Creation (2026-12-09):** Added [Workforce Briefs Are Bounded and Report What Was Cut](/decisions/workforce-briefs-are-bounded.md) and [The First Workforce Release Reads OpenSpec Context Only](/decisions/workforce-reads-openspec-context-only.md).
* **Creation (2026-12-09):** Added [The Workforce Portfolio Is a Read-Only Projection](/decisions/workforce-portfolio-is-a-read-only-projection.md) and a portfolio section to [Local Project Workforce](/concepts/local-workforce.md).
