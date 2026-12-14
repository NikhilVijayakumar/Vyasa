# **Vyasa — Project Delivery and Documentation Teams**

We have now defined the engineering teams responsible for development, security, design, architecture and maintenance. However, these teams should not independently decide what to implement, create uncoordinated tasks or determine whether a project is complete.

We need two additional departments:

- **Project Planning and Delivery Management Team** — manages projects, milestones, epics, stories, tasks, dependencies, sprint planning and delivery in Yojana.
- **Documentation and Knowledge Management Team** — prepares, reviews, maintains, audits and formally signs off engineering documentation.

We also need independent **QA and Process Audit Teams** to ensure that the work delivered by every department meets the approved requirements and Definition of Done.

These should be designed specifically for virtual AI employees, not simply copied from a conventional human software organisation.

## **1. Complete Vyasa organisation**

# **Vyasa Engineering Head**

Engineering delivery, governance and continuous improvement

**Project Management**

Project Manager

Business Analysts

Scrum Master

Planning Specialists

Delivery Coordinator

Manages work in Yojana

**Documentation**

Documentation Lead

Specification Specialists

Technical Writers

Knowledge Specialists

Documentation Auditors

Manages engineering knowledge

**Engineering and Development**

Framework Teams

Application Teams

Security Team

Design & UX Team

Architecture Team

Maintenance Team

**Quality Assurance**

QA Lead

Functional QA

Integration QA

Regression QA

Verifies the delivered outcome

**Process Audit**

Audit Lead

Planning Auditor

Delivery Auditor

Compliance Auditor

Verifies process and completion evidence

Yojana

Projects and work

Samanvaya

Employees and workflows

Vyasa

Engineering intelligence

Dhi remains outside this organisation until the individual departments and their workflows are properly defined, implemented and validated.

# **2. Project Planning and Delivery Management Team**

**Objective:** Convert an engineering requirement into a fully planned, coordinated, executable and independently verified project inside Yojana.

This team owns the planning and delivery process. It does not independently make technical decisions that belong to the engineering specialists.

## **2.1 Employees and responsibilities**

| Employee                       | Responsibility                                                            |
| ------------------------------ | ------------------------------------------------------------------------- |
| Project Management Lead        | Owns overall project planning and delivery governance                     |
| Project Manager                | Manages individual projects, milestones, dependencies and delivery        |
| Senior Business Analyst        | Understands requirements, resolves ambiguity and coordinates stakeholders |
| Requirements Analyst           | Analyses individual requirements and existing functionality               |
| Epic Planning Specialist       | Converts project objectives into epics                                    |
| Story Planning Specialist      | Converts epics into independently deliverable stories                     |
| Acceptance Criteria Specialist | Defines measurable acceptance criteria and Definition of Done             |
| Scrum Master                   | Plans execution batches, coordinates teams and resolves blockers          |
| Task Coordination Specialist   | Coordinates task creation with development, QA and audit leads            |
| Dependency Planning Specialist | Identifies dependencies, sequencing and cross-team contracts              |
| Estimation Specialist          | Estimates tokens, execution time, cost and resource requirements          |
| Risk Management Specialist     | Identifies project risks, limitations and unresolved decisions            |
| Delivery Coordinator           | Tracks progress, handoffs and completion                                  |
| Change Management Specialist   | Manages changes to approved plans and requirements                        |
| Project Closure Specialist     | Consolidates completion evidence and prepares final sign-off              |

These are logical employee roles. Initially, one execution profile may support several roles, provided that independent verification and approval boundaries remain intact.

## **2.2 Ownership hierarchy inside Yojana**

**Project**

Project Manager

Project objectives, scope, milestones and delivery targets

**Milestone**

Project Manager + Product Owner

A measurable product or engineering outcome

**Epic**

Business Analyst + Epic Planning Specialist

A substantial capability or engineering objective

**Story**

Assigned Team Lead

An independently verifiable deliverable

**Task**

Assigned AI employee

Atomic work with inputs, outputs and acceptance criteria

**Execution attempt**

Selected model and harness

Actual execution, feedback, tokens, time and evidence

The Project Manager should not create every development task directly. The relevant Team Lead should own technical task decomposition after discussing the story with its specialists.

This gives the project management team control over delivery while preserving technical ownership within engineering teams.

# **3. Project planning workflow**

## **3.1 Project initiation**

The Project Manager and Business Analyst first understand the requested capability.

They should investigate existing functionality before assuming that new development is necessary.

| Activity                       | Responsible employee                | Output                        |
| ------------------------------ | ----------------------------------- | ----------------------------- |
| Understand the requirement     | Business Analyst                    | Requirement analysis          |
| Inspect existing capabilities  | Business Analyst + Vyasa            | Existing functionality report |
| Identify affected applications | Dependency Specialist               | Application impact            |
| Identify affected frameworks   | Software Architect                  | Framework impact              |
| Define project scope           | Project Manager                     | Project charter               |
| Identify constraints           | Risk Specialist                     | Risk and limitation register  |
| Define milestones              | Project Manager + Product Owner     | Milestone plan                |
| Estimate feasibility           | Engineering Leads                   | Technical feasibility report  |
| Review and approve             | Relevant leads and authorised owner | Approved project              |

The Project Manager then creates the project and approved milestones in Yojana.

## **3.2 Epic planning**

Each milestone is decomposed into epics.

The Epic Planning Specialist should coordinate with all relevant engineering leads before finalising the epics.

For example, consider a project to improve the design quality of an existing application.

**Project: Application UI Modernisation**

Improve design consistency, usability and visual quality

**Milestone 1 — Design foundation**

Epic 1: Design token standardisation

Epic 2: Typography and colour system

Epic 3: Shared Prati component improvements

**Milestone 2 — Application experience**

Epic 4: Screen layout and component placement

Epic 5: Navigation and interaction improvements

Epic 6: Theme and localization improvements

**Milestone 3 — Quality and release**

Epic 7: UI performance optimisation

Epic 8: Full visual and functional regression

Epic 9: Documentation and release readiness

Each epic must have an owner, expected outcome, dependencies, scope, affected applications, applicable frameworks and completion criteria.

## **3.3 Story planning**

The Story Planning Specialist and Business Analyst prepare the initial stories. The relevant engineering teams then participate in refining them.

**Business Analyst**

Drafts the story and explains the intended outcome

**Development Lead**

Technical feasibility

**Architecture Lead**

Framework and architectural impact

**QA Lead**

Testability and acceptance criteria

**Audit Lead**

Required process and evidence

**Documentation Lead**

Documentation deliverables

**Relevant specialists**

Security, design, maintenance and other concerns

**Business Analyst consolidates feedback**

Resolves conflicts, updates the story and records decisions

**Story approved and registered in Yojana**

Ready for technical task decomposition

This discussion should happen before development begins, not after QA discovers that important requirements were missed.

## **3.4 Definition of Ready**

Every story must satisfy a Definition of Ready before being included in an execution sprint.

### **Story readiness checklist**

Proposed common readiness criteria

Objective and expected outcome are clear

Functional requirements are defined

Acceptance criteria are measurable

Existing functionality has been considered

Affected frameworks and applications are identified

Dependencies and contracts are documented

Relevant engineering leads have reviewed the story

QA requirements are understood

Audit evidence requirements are defined

Documentation deliverables are identified

Blocking questions are resolved

A responsible Story Lead is assigned

A story failing its Definition of Ready should return to the relevant planning employee with specific feedback.

It should not be assigned to development prematurely.

# **4. Collaborative task creation inside Yojana**

This is an important architectural decision.

The Project Manager should own the story's delivery, but each team should propose the tasks required for its own responsibilities.

| Team          | Tasks it proposes                                             |
| ------------- | ------------------------------------------------------------- |
| Development   | Implementation, refactoring and unit tests                    |
| Architecture  | Design, contracts and conformance review                      |
| Security      | Security assessment and remediation                           |
| Design        | Prototypes, visual improvements and usability checks          |
| Maintenance   | Dependency and compatibility checks                           |
| Documentation | Requirements, specifications and implementation documentation |
| QA            | Functional, integration and regression verification           |
| Audit         | Planning, compliance and Definition of Done assessment        |

The Scrum Master consolidates these tasks, checks dependencies and registers the approved task graph in Yojana.

## **4.1 Example: Complete story task breakdown**

Consider the following story:

**Story: Standardise application typography using Prati design tokens.**

Planning and preparation

T01

Inspect current typography and hardcoded fonts

Typography Expert

T02

Analyse existing typography tokens in Prati

Design Token Expert

T03

Prepare typography improvement plan

Design Lead

T04

Review architectural and localization impact

Architecture and Localization Experts

T05

Prepare approved specification

Specification Specialist

Development

T06

Implement missing typography tokens

Prati Developer

T07

Replace hardcoded application typography

React Developer

T08

Add deterministic typography checks

Conformance Developer

T09

Update typography documentation

Technical Writer

Independent verification

T10

Verify typography token conformance

Design Token Reviewer

T11

Review rendered typography and readability

Independent Typography Reviewer

T12

Verify supported languages and themes

Localization and Theme QA

T13

Execute functional and visual regression

QA Tester

T14

Review and approve documentation

Documentation Reviewer

T15

Audit planned versus delivered work

Process Auditor

T16

Approve story completion

Story Lead, based on independent approvals

These 16 tasks are an illustrative breakdown. Some can execute in parallel, and smaller stories may need substantially fewer tasks.

The QA and audit tasks should be created during planning, even though their execution occurs later.

## **4.2 Task dependency graph**

\#chatgpt-mermaid-\_r_187\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_187\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_187\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_187\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_187\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_187\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_187\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_187\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_187\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_187\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_187\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_187\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_187\_ p{margin:0;}#chatgpt-mermaid-\_r_187\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_187\_ .label text,#chatgpt-mermaid-\_r_187\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ .node rect,#chatgpt-mermaid-\_r_187\_ .node circle,#chatgpt-mermaid-\_r_187\_ .node ellipse,#chatgpt-mermaid-\_r_187\_ .node polygon,#chatgpt-mermaid-\_r_187\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .rough-node .label text,#chatgpt-mermaid-\_r_187\_ .node .label text,#chatgpt-mermaid-\_r_187\_ .image-shape .label,#chatgpt-mermaid-\_r_187\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_187\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .rough-node .label,#chatgpt-mermaid-\_r_187\_ .node .label,#chatgpt-mermaid-\_r_187\_ .image-shape .label,#chatgpt-mermaid-\_r_187\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_187\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_187\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_187\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_187\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_187\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_187\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_187\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_187\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_187\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_187\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_187\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_187\_ .icon-shape,#chatgpt-mermaid-\_r_187\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_187\_ .icon-shape p,#chatgpt-mermaid-\_r_187\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_187\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_187\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_187\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_187\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_187\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_187\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_187\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_187\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_187\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_187\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_187\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_187\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_187\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_187\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_187\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_187\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_187\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .node rect,#chatgpt-mermaid-\_r_187\_ .node circle,#chatgpt-mermaid-\_r_187\_ .node ellipse,#chatgpt-mermaid-\_r_187\_ .node polygon,#chatgpt-mermaid-\_r_187\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_187\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_187\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_187\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_187\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_187\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Approved StoryTechnical PlanningDevelopment Task PlanningQA Task PlanningDocumentation PlanningAudit Task PlanningImplementationTest PreparationDocumentation DraftConformance VerificationFunctional QADocumentation UpdateDocumentation ReviewStory AuditDefinition of Done met?Story Sign-offTargeted Corrective TaskReverify affected workYesNo

The existing graph infrastructure can validate the task dependencies, identify parallel work and determine which verification tasks must be repeated when something changes.

The corrective feedback loop should be represented as new execution attempts or state transitions, rather than introducing circular dependencies into the executable task DAG.

# **5. Standard task definition**

Every task registered in Yojana should have a structured execution contract.

| Field                   | Purpose                                        |
| ----------------------- | ---------------------------------------------- |
| Task ID                 | Unique identity                                |
| Parent story            | Traceability to the approved requirement       |
| Task category           | Development, documentation, QA, audit or other |
| Responsible team        | Ownership                                      |
| Assigned employee       | Execution responsibility                       |
| Reviewer                | Independent verification responsibility        |
| Objective               | What the task must achieve                     |
| Inputs                  | Required documents, code and previous outputs  |
| Dependencies            | Tasks that must complete first                 |
| Applicable rules        | Framework and engineering policies             |
| Deliverables            | Expected outputs                               |
| Acceptance criteria     | Conditions for successful completion           |
| Verification method     | How completion will be demonstrated            |
| Definition of Done      | Mandatory completion gates                     |
| Execution profile       | Supported model and harness                    |
| Token and time estimate | Resource planning                              |
| Permissions             | Allowed repository and tool operations         |
| Feedback history        | Findings and corrective attempts               |
| Sign-off evidence       | Final approval record                          |

For local AI models, the task should be atomic enough to execute reliably without requiring the employee to interpret the entire project.

# **6. Sprint and execution planning team**

As discussed previously, your AI employee sprints should not follow the conventional two-week human sprint model.

The Scrum Master should plan execution based on actual employee benchmarks, token consumption, model speed, resource availability and human involvement.

## **6.1 Sprint planning inputs**

| Factor                  | Planning consideration                                 |
| ----------------------- | ------------------------------------------------------ |
| Task complexity         | Which employee and model can perform the work reliably |
| Estimated input tokens  | Context loading cost                                   |
| Estimated output tokens | Generation requirements                                |
| Tokens per second       | Expected generation duration                           |
| GPU availability        | Local execution capacity                               |
| Cloud usage             | Available model limits and cost                        |
| Dependencies            | Which tasks can execute in parallel                    |
| Human involvement       | Permission and approval requirements                   |
| Expected rework         | Historical correction and retry rates                  |
| Priority                | Business importance and engineering risk               |

### **AI sprint generation estimate**

Illustrative local model execution calculator

Number of tasks

**20**

Average output tokens per task

**4,000**

Generation speed

**35 tokens/sec**

Additional generation for rework

**20%**

Estimated output tokens

# **96,000**

Sequential generation time

# **0.76 hours**

Excludes prompt processing, tool execution, model loading, testing and approval delays. Real scheduling must include those measurements.

The Estimation Specialist provides these estimates from actual historical execution data. The Scrum Master uses them to prepare the sprint.

The Project Manager should receive a revised completion forecast when tasks take longer than expected or when dependencies become blocked.

# **7. Documentation and Knowledge Management Team**

This department should be treated as an engineering team in its own right.

Documentation is particularly important in your system because **the primary consumers of engineering documentation are both humans and AI employees**.

Poor documentation will directly affect employee reasoning, implementation quality, token consumption and the reliability of smaller local models.

## **7.1 Documentation organisation**

## **Documentation Lead**

Owns documentation quality, completeness and lifecycle

**Requirements & Specifications**

Requirements Documentation Specialist

Specification Specialist

Gherkin Specialist

Contract Documentation Specialist

**Technical Documentation**

Architecture Documentation Specialist

Technical Writer

Diagram Specialist

Framework Documentation Specialist

**Knowledge Management**

Knowledge Architect

OKF Specialist

AI Readability Specialist

Repository Documentation Specialist

**Documentation Assurance**

Technical Documentation Reviewer

Consistency Specialist

Traceability Specialist

Documentation Auditor

**Documentation Lifecycle Specialist**

Versioning, ownership, review status, stale documentation and archival

## **7.2 Employee responsibilities**

| Employee                              | Specific responsibility                                                   |
| ------------------------------------- | ------------------------------------------------------------------------- |
| Requirements Documentation Specialist | Produces clear functional and non-functional requirements                 |
| Specification Specialist              | Describes expected system behaviour precisely                             |
| Gherkin Specialist                    | Creates testable Given–When–Then scenarios                                |
| Contract Documentation Specialist     | Documents API, CLI, IPC, data and agent contracts                         |
| Architecture Documentation Specialist | Documents architecture, layers, dependencies and patterns                 |
| Technical Writer                      | Explains implementation and usage clearly                                 |
| Diagram Specialist                    | Produces accurate Mermaid and architecture diagrams                       |
| Framework Documentation Specialist    | Documents intended framework usage and conformance rules                  |
| Knowledge Architect                   | Organises knowledge across repositories and domains                       |
| OKF Specialist                        | Ensures documents follow your adopted OKF conventions                     |
| AI Readability Specialist             | Evaluates whether AI employees can act on the documentation               |
| Repository Documentation Specialist   | Maintains repository indexes, README files and navigation                 |
| Technical Documentation Reviewer      | Independently verifies technical accuracy                                 |
| Consistency Specialist                | Detects contradictory or duplicated documentation                         |
| Traceability Specialist               | Connects requirements, specifications, code and tests                     |
| Documentation Auditor                 | Verifies compliance with the documentation process and Definition of Done |
| Documentation Lifecycle Specialist    | Monitors outdated documents and manages revisions                         |

The documentation team should collaborate with domain experts rather than independently invent technical descriptions.

For example, an Architecture Documentation Specialist may write the Astra architecture document, but the Astra Lead and React Architecture Expert must verify that it correctly describes the architecture.

# **8. Documentation categories**

Every category of document should have a standard template, owner, required reviewers and Definition of Done.

| Category      | Documents                                                               |
| ------------- | ----------------------------------------------------------------------- |
| Project       | Charter, scope, milestones, delivery plan                               |
| Requirements  | Functional requirements, non-functional requirements                    |
| Specification | Behaviour specifications, Gherkin scenarios                             |
| Architecture  | System design, architecture diagrams, ADRs                              |
| Contracts     | API, CLI, IPC, data and agent output contracts                          |
| Framework     | Intended usage, rules, examples and migration guides                    |
| Development   | Implementation guides, coding standards                                 |
| Design        | Design tokens, UI guidelines, accessibility and UX standards            |
| Security      | Threat models, security rules, audit and remediation reports            |
| Maintenance   | Technology inventory, upgrade decisions and compatibility reports       |
| Testing       | Test plans, test scenarios and verification reports                     |
| Operations    | Installation, configuration, troubleshooting and recovery               |
| Release       | Release notes, migration instructions and known limitations             |
| Knowledge     | Employee knowledge bases, repository indexes and technical references   |
| Process       | Workflows, authority, employee responsibilities and completion criteria |

Each project should generate only the documentation relevant to its scope. A small bug fix should not automatically require every document category.

# **9. Documentation creation workflow**

Documentation should have its own collaborative workflow, similar to development.

**1. Identify documentation requirement**

Project Manager or Documentation Lead identifies required deliverables

**2. Define document scope**

Purpose, audience, owner, applicable template and acceptance criteria

**3. Collect technical inputs**

Requirements, repository graph, source code and existing decisions

**4. Discuss with relevant teams**

Resolve ambiguities and confirm technical understanding

**5. Prepare document plan**

Sections, references, diagrams, scenarios and deliverables

**6. Draft documentation**

Assigned documentation specialist produces the initial version

**7. Domain expert review**

Framework, architecture, security, design or other experts verify technical facts

**8. Documentation quality review**

Structure, clarity, consistency, completeness and AI readability

**9. Deterministic verification**

Links, schema, references, Mermaid syntax and applicable scenarios

**10. Documentation audit**

Verify process, review evidence and Definition of Done

**11. Final sign-off**

Technical owner and Documentation Lead approve the final revision

**12. Publish and index**

Store the approved document and update the knowledge graph

At every review stage, the reviewer provides structured feedback when a problem is identified. The responsible writer corrects the affected section and submits it for reverification.

The entire document should not need to be rewritten because one section contains an issue.

## **9.1 Example documentation review matrix**

Consider `astra-architecture.md`.

| Reviewer                  | What they approve                             |
| ------------------------- | --------------------------------------------- |
| Astra Lead                | Framework architecture and intended usage     |
| React Architecture Expert | MVVM, state and component responsibilities    |
| Electron Expert           | Main, renderer and bridge boundaries          |
| Security Expert           | Security architecture and permissions         |
| Performance Expert        | Documented performance practices              |
| Gherkin Specialist        | Behaviour examples and scenarios              |
| Diagram Specialist        | Accuracy of architecture diagrams             |
| AI Readability Specialist | Whether AI employees can use the document     |
| Documentation Reviewer    | Clarity, structure and consistency            |
| Documentation Auditor     | Evidence that required reviews were completed |

Only applicable reviewers should participate. A document describing a typography token does not require the Electron Security Expert to review it.

# **10. Documentation quality assessment**

A documentation review should not be a generic task that asks an AI employee whether a document is good.

Each specialist must assess a clearly defined quality dimension.

| Dimension          | Evaluation                                                      |
| ------------------ | --------------------------------------------------------------- |
| Technical accuracy | Does it correctly describe the system?                          |
| Completeness       | Are all required subjects covered?                              |
| Clarity            | Can the intended audience understand it?                        |
| Consistency        | Does it contradict other approved documents?                    |
| Traceability       | Is it linked to requirements, code, rules and tests?            |
| Actionability      | Can an AI employee perform the described work?                  |
| Structure          | Does it follow the approved document template?                  |
| Granularity        | Is each document focused on an appropriate subject?             |
| Discoverability    | Can employees locate the relevant information?                  |
| Currency           | Does it reflect the applicable implementation version?          |
| Testability        | Can documented behaviour be verified?                           |
| Example quality    | Are correct and incorrect usage examples provided where needed? |

### **Documentation quality benchmark**

Illustrative comparison before and after documentation improvement

Technical accuracy

72

96

Completeness

58

93

Consistency

62

95

AI readability

55

94

Traceability

45

90

Actionability

60

96

Discoverability

65

94

Testability

50

91

Before

After

The actual scoring criteria should be defined in a documentation benchmark specification. Scores can help prioritise improvements, but cannot substitute for mandatory technical and completeness checks.

# **11. AI readability — a dedicated specialist**

I consider this especially important for your system.

A document might be understandable to a senior human developer but unsuitable for a smaller local AI model.

The AI Readability Specialist should evaluate whether the documentation provides explicit responsibilities, unambiguous instructions, clear input and output expectations, specific examples, required tools, applicable rules and verifiable outcomes.

### **Example**

**Weak documentation**

Use the appropriate service layer and follow the application architecture. Ensure error handling is implemented correctly.

Requires the employee to infer the architecture, applicable rules and expected error behaviour.

**AI-actionable documentation**

Views invoke ViewModel methods. ViewModels invoke repositories. Views must not import repositories. Repository failures return the defined error contract.

Provides explicit responsibilities and checkable rules.

We can also benchmark documentation indirectly.

Give different AI models the same implementation task using different versions of the documentation. Compare conformance, accuracy, first-pass success, token consumption and required corrections.

This allows the Documentation Team to measure whether its improvements actually help AI employees perform better.

# **12. How the existing graph helps documentation management**

You already have graph infrastructure. The Documentation Team and Project Management Team should reuse it rather than create separate graph systems.

## **Graph analysis capabilities**

| Analysis                             | Benefit                                            |
| ------------------------------------ | -------------------------------------------------- |
| Requirement without story            | Detect requirements missing from the project plan  |
| Story without tasks                  | Detect incomplete task decomposition               |
| Story without QA coverage            | Detect unverified functionality                    |
| Story without audit task             | Detect missing mandatory process verification      |
| Code without specification           | Detect undocumented behaviour                      |
| Specification without implementation | Detect undelivered requirements                    |
| Requirement without test             | Detect acceptance coverage gaps                    |
| Document without owner               | Detect unmaintained knowledge                      |
| Document without review              | Detect unapproved documentation                    |
| Framework change affecting documents | Identify documentation that may require revision   |
| Duplicate requirements               | Identify candidates for consolidation              |
| Invalid document references          | Detect broken knowledge relationships              |
| Dependency impact                    | Identify affected stories, tasks and documentation |
| Orphaned task                        | Detect work not connected to an approved objective |

Structural checks can be deterministic. Identifying semantic contradictions or genuinely duplicate requirements may additionally require specialist reasoning.

# **13. Documentation versioning and sign-off**

Documents should have their own lifecycle status.

1

**Draft**

Initial content under preparation

2

**Under technical review**

Relevant engineering specialists evaluate accuracy

3

**Changes requested**

Specific feedback assigned to the author

4

**Under documentation review**

Quality, consistency and completeness verified

5

**Under audit**

Definition of Done and required evidence verified

6

**Approved**

Required owners have signed off

7

**Published**

Available as authoritative employee knowledge

8

**Revision required**

A relevant source or implementation has changed

9

**Superseded / Archived**

Replaced by a newer approved version

The sign-off must apply to a specific document revision or content hash. If a substantive change is made after approval, the affected approvals must be invalidated and the relevant reviews repeated.

This prevents the system from treating an edited but unreviewed document as authoritative.

### **Example document metadata**

```
document_id: ASTRA-ARCH-001
title: Astra Application Architecture
type: architecture

version: 1.3.0
status: approved

owner: astra-lead
author: architecture-documentation-specialist

applicable_framework:
  name: Astra
  version: 1.3.0

references:
  requirements:
    - REQ-ASTRA-001
  rules:
    - ASTRA-ARCH-003

required_reviews:
  - architecture
  - security
  - documentation
  - audit

approval:
  technical_review: passed
  documentation_review: passed
  process_audit: passed
  definition_of_done: passed
```

This is an illustrative metadata structure. The real implementation should also record reviewer identity, execution attempt, approval timestamp, evidence and exact approved revision.

# **14. Documentation Definition of Done**

Every document category should have specific completion requirements, supported by a common baseline.

### **Document completion gate**

0/16

Document purpose and scope are defined

Required template and OKF metadata are complete

All mandatory sections are present

Technical statements are supported by evidence

Applicable framework versions are identified

Required domain specialists have reviewed it

Reviewer feedback has been resolved

Diagrams match the described architecture

Examples and scenarios are correct where applicable

References and links are valid

No unresolved blocking contradictions exist

AI readability assessment is complete where applicable

Documentation quality review has passed

Independent documentation audit has passed

Required owners have signed off the exact revision

Document is published and indexed

Document completion criteria pending

Interactive example. In Vyasa, these checks must be backed by actual review evidence, not manually ticked without verification.

# **15. Independent Quality Assurance Team**

The QA Team must participate during story planning rather than waiting for implementation to finish.

## **15.1 Employees**

| Employee                           | Responsibility                                                |
| ---------------------------------- | ------------------------------------------------------------- |
| QA Lead                            | Owns overall quality strategy and verification coverage       |
| Test Planning Specialist           | Converts requirements and acceptance criteria into test plans |
| Functional QA Specialist           | Verifies intended functionality                               |
| Integration QA Specialist          | Verifies interactions between systems and frameworks          |
| Regression Specialist              | Ensures existing functionality remains intact                 |
| Test Automation Developer          | Implements reusable automated tests                           |
| Test Data Specialist               | Creates controlled test fixtures and scenarios                |
| Performance QA Specialist          | Measures performance against agreed targets                   |
| Visual QA Specialist               | Verifies UI appearance and visual changes                     |
| Security QA Specialist             | Independently verifies security-related corrections           |
| Conformance Auditor                | Verifies framework compliance                                 |
| Acceptance Verification Specialist | Confirms story acceptance criteria are satisfied              |

## **15.2 QA planning responsibilities**

Before development begins, the QA Lead should review each story and identify functional tests, negative scenarios, edge cases, integration contracts, regression scope, non-functional requirements and the evidence necessary for final acceptance.

The QA team should register its own tasks in the proposed Yojana story plan.

QA test design can run in parallel with development planning where contracts and requirements are sufficiently defined.

## **15.3 Verification output**

Every verification task should produce a structured result.

```
verification_id: QA-001
story_id: STORY-001
task_id: TASK-010

verified_requirement: REQ-003

checks:
  - criterion: User-facing strings use localization keys
    status: pass

  - criterion: All supported languages contain required keys
    status: fail

findings:
  - missing translation keys in supported locale

decision: changes_required
```

The failed criterion becomes a corrective assignment to the responsible employee. QA verifies the correction and any potentially affected functionality.

# **16. Independent Process Audit Team**

QA and audit must remain separate responsibilities.

| QA asks                                           | Audit asks                                            |
| ------------------------------------------------- | ----------------------------------------------------- |
| Does the functionality work?                      | Was the approved requirement delivered?               |
| Do the tests pass?                                | Were the required tests actually performed?           |
| Does the implementation meet acceptance criteria? | Is there valid evidence supporting that conclusion?   |
| Are regressions present?                          | Was the required regression scope followed?           |
| Does the document describe correct behaviour?     | Was the document independently reviewed and approved? |

## **16.1 Employees**

| Employee                        | Responsibility                                                 |
| ------------------------------- | -------------------------------------------------------------- |
| Audit Lead                      | Owns engineering process assurance                             |
| Requirements Auditor            | Verifies requirements and approval evidence                    |
| Planning Auditor                | Verifies story and task planning completeness                  |
| Architecture Compliance Auditor | Checks required architectural reviews and conformance evidence |
| Development Process Auditor     | Checks implementation against the approved plan                |
| QA Process Auditor              | Verifies test scope and quality evidence                       |
| Documentation Auditor           | Verifies documentation completion and sign-off                 |
| Traceability Auditor            | Verifies connections between requirements and deliverables     |
| Delivery Auditor                | Audits story, epic and milestone completion                    |
| Release Readiness Auditor       | Verifies release gates and required approvals                  |

## **16.2 Audit levels**

**Task audit**

Was the assigned work completed with valid evidence?

**Story audit**

Were all requirements, tasks, reviews and acceptance criteria completed?

**Epic audit**

Do the completed stories collectively deliver the intended capability?

**Milestone audit**

Has the agreed engineering or product outcome been achieved?

**Project audit**

Has the entire project met its approved scope, quality and delivery objectives?

Your original workflow details explicitly mentioned that checking against the plan currently covers stories, but not epics or milestones. This audit hierarchy addresses that gap.

Completing all child stories is necessary, but it does not automatically prove that an epic or milestone has achieved its intended outcome.

# **17. Definition of Done at every level**

I would implement a layered Definition of Done, rather than one generic completion flag in Yojana.

| Level     | Required completion                                                                         |
| --------- | ------------------------------------------------------------------------------------------- |
| Task      | Deliverables produced, acceptance criteria passed and applicable review completed           |
| Story     | All mandatory tasks complete, QA passed, documentation approved and audit passed            |
| Epic      | All required stories complete, cross-story integration verified and epic objective achieved |
| Milestone | All required epics complete, milestone acceptance criteria verified and risks resolved      |
| Project   | All required milestones approved, release obligations satisfied and closure audit completed |
| Document  | Technical review, quality review, audit and revision-specific sign-off completed            |

## **17.1 Story completion gate**

### **Example story sign-off dashboard**

Illustrative status for a story awaiting completion

Requirements approved

Passed

Implementation complete

Passed

Framework conformance

Passed

Security verification

Passed

Functional QA

Passed

Integration QA

Passed

Regression verification

Passed

Documentation review

Passed

Documentation audit

Pending

Story process audit

Pending

Final owner sign-off

Pending

**Story cannot be closed**

Documentation approval and independent audit are still pending.

Yojana should enforce these conditions deterministically.

The AI employee should not have the ability to simply declare a story complete when mandatory gates are missing.

For checks that genuinely do not apply, the approved plan should record them as not applicable with a reason. Not applicable, not checked and passed must remain distinct statuses.

# **18. Sign-off authority**

Signing off work should be a structured responsibility rather than a generic AI approval.

| Deliverable          | Required sign-off                                          |
| -------------------- | ---------------------------------------------------------- |
| Requirements         | Business Analyst and authorised requirement owner          |
| Project plan         | Project Manager and relevant approving owner               |
| Epic plan            | Project Manager and relevant Team Leads                    |
| Story plan           | Story Lead, QA Lead and planning authority                 |
| Architecture design  | Software Architect and affected Framework Leads            |
| UI design            | Design Lead and relevant design specialists                |
| Security remediation | Independent security reviewer                              |
| Implementation       | Independent technical reviewer                             |
| Test verification    | QA Lead or delegated independent verifier                  |
| Documentation        | Technical owner and Documentation Lead, supported by audit |
| Story completion     | Story Lead after QA and audit gates                        |
| Epic completion      | Project Manager after epic audit                           |
| Milestone completion | Project Manager and authorised outcome owner               |
| Project closure      | Engineering Head and authorised project owner              |

Sign-off should record the employee, role, authority, revision, evidence, decision, timestamp and any approved exceptions.

An employee must not independently approve their own work. For high-risk decisions, independent review should ideally use a different execution profile as well, to reduce correlated model errors.

# **19. Cross-team discussion and coordination**

Your idea that teams should discuss work before creating tasks is correct. However, I would implement these discussions differently from human meetings.

AI employees do not need long conversational meetings. They need a structured consultation and decision process.

**Consultation initiated**

Project Manager, Business Analyst or Story Lead

**Shared consultation package**

Requirement, existing design, repository evidence, proposed approach and specific questions

Development Lead

Independent response

Architecture Lead

Independent response

QA Lead

Independent response

Audit Lead

Independent response

Documentation Lead

Independent response

Relevant Specialist Leads

Independent response

**Consolidation**

Agreements, disagreements, risks, proposed tasks and dependencies

**Final decision and plan**

Resolve blocking concerns and update Yojana

### **Structured team response**

```
consultation_id: CONS-001
story_id: STORY-023
responding_team: documentation

assessment: changes_required

concerns:
  - The new command contract is not documented.
  - Error behaviour requires clarification.

proposed_tasks:
  - title: Update CLI command contract
    type: documentation
    depends_on:
      - approved_command_design

  - title: Review command contract documentation
    type: documentation_review

blocking_questions:
  - What error contract applies when execution times out?

approval: pending
```

The coordinator consolidates these responses and requests further input only from the teams whose concerns remain unresolved.

This avoids repeatedly sending the entire discussion to every employee.

The discussion records should be preserved as decision evidence, but Yojana should expose the final approved decision and unresolved issues rather than forcing employees to read all previous messages.

# **20. Project and documentation management workflows**

I would add the following workflow families to the Vyasa catalog.

## **Project management workflows**

| ID    | Workflow                                      |
| ----- | --------------------------------------------- |
| PM-01 | Project initiation and feasibility            |
| PM-02 | Requirement analysis and approval             |
| PM-03 | Milestone planning                            |
| PM-04 | Epic creation and review                      |
| PM-05 | Story creation and refinement                 |
| PM-06 | Cross-team consultation                       |
| PM-07 | Technical task decomposition                  |
| PM-08 | QA, documentation and audit task coordination |
| PM-09 | Dependency analysis and validation            |
| PM-10 | Sprint planning and resource estimation       |
| PM-11 | Execution monitoring and blocker management   |
| PM-12 | Requirement and scope change management       |
| PM-13 | Story completion and sign-off                 |
| PM-14 | Epic completion and sign-off                  |
| PM-15 | Milestone completion and sign-off             |
| PM-16 | Project closure and retrospective             |

## **Documentation workflows**

| ID     | Workflow                                    |
| ------ | ------------------------------------------- |
| DOC-01 | Documentation requirement assessment        |
| DOC-02 | Documentation planning                      |
| DOC-03 | Requirement and specification documentation |
| DOC-04 | Architecture documentation                  |
| DOC-05 | Contract documentation                      |
| DOC-06 | Framework documentation                     |
| DOC-07 | Technical documentation                     |
| DOC-08 | Technical expert review                     |
| DOC-09 | Documentation quality review                |
| DOC-10 | AI readability assessment                   |
| DOC-11 | Documentation consistency and traceability  |
| DOC-12 | Documentation audit                         |
| DOC-13 | Documentation sign-off and publication      |
| DOC-14 | Documentation change impact analysis        |
| DOC-15 | Stale documentation remediation             |
| DOC-16 | Knowledge indexing and maintenance          |

## **QA and audit workflows**

| ID     | Workflow                               |
| ------ | -------------------------------------- |
| QA-01  | Test planning                          |
| QA-02  | Functional verification                |
| QA-03  | Integration verification               |
| QA-04  | Regression verification                |
| QA-05  | Non-functional verification            |
| QA-06  | Acceptance verification                |
| QA-07  | Corrective feedback and reverification |
| AUD-01 | Planning audit                         |
| AUD-02 | Task and story audit                   |
| AUD-03 | Documentation audit                    |
| AUD-04 | Epic audit                             |
| AUD-05 | Milestone audit                        |
| AUD-06 | Project closure audit                  |
| AUD-07 | Release readiness audit                |

These are reusable logical workflows. Many should be implemented as shared sub-workflows rather than entirely separate implementations.

For example, the existing F5 framework documentation upkeep workflow can invoke the appropriate DOC workflows.

# **21. Additional capabilities required in Yojana**

Yojana should become the source of truth for project execution and completion evidence.

| Capability                | Purpose                                              |
| ------------------------- | ---------------------------------------------------- |
| Hierarchical planning     | Project, milestone, epic, story and task management  |
| Consultation records      | Structured cross-team discussions                    |
| Team task proposals       | Allow teams to propose work before approval          |
| Planning revisions        | Track changes to approved plans                      |
| Dependency graph          | Manage task and story dependencies                   |
| Definition of Ready       | Prevent premature execution                          |
| Definition of Done        | Prevent premature completion                         |
| Approval gates            | Enforce required reviews                             |
| Feedback management       | Assign corrective work                               |
| Document registry         | Track required documentation and approval state      |
| Evidence registry         | Link tests, reports, code revisions and deliverables |
| Sign-off records          | Preserve formal approval evidence                    |
| Execution estimates       | Tokens, duration and cost                            |
| Sprint capacity           | Model, GPU and human availability                    |
| Change impact             | Reopen affected deliverables when necessary          |
| Progress roll-up          | Consolidate task, story, epic and milestone progress |
| Risk and blocker register | Highlight issues preventing completion               |

Samanvaya should remain responsible for defining the teams, employees, skills, workflow templates and execution policies.

Yojana records the actual instances of these workflows for a project.

# **22. Proposed Yojana project dashboard**

# **UI Modernisation**

Project delivery overview · Illustrative data

In progress

Milestones

# **1 / 3**

Epics

# **4 / 9**

Stories

# **18 / 32**

Tasks

# **142 / 196**

**Department progress**

Planning

100%

Architecture

92%

Development

76%

Design & UX

83%

Security

88%

Documentation

61%

QA

54%

Audit

42%

**Documentation status**

Required documents

24

Drafted

22

Technically reviewed

19

Audited

15

Signed off

14

**Items preventing completion**

2 stories require technical clarification

3 documentation reviews pending

4 stories awaiting independent audit

Progress percentages alone do not establish that mandatory completion gates have passed.

This gives you visibility into why a project is incomplete, even when development itself has finished.

# **23. Complete engineering delivery lifecycle**

Combining everything we have discussed, this is how Vyasa should operate.

**1. Project initiation**

Project Manager + Business Analyst

Understand objectives and define scope

**2. Milestone and epic planning**

Project Management Team

Define measurable engineering outcomes

**3. Story refinement**

Business Analyst + Team Leads

Discuss requirements, constraints and acceptance criteria

**4. Collaborative task planning**

Development, QA, Documentation and Audit Leads

Define every task needed to deliver and verify the story

**5. Sprint preparation**

Scrum Master + Estimation Specialist

Schedule tasks based on model capability, time and resources

**6. Engineering execution**

Relevant engineering teams

Implement approved work and produce evidence

**7. Documentation preparation**

Documentation Team

Produce and update required knowledge and specifications

**8. Independent verification**

QA and technical specialists

Verify functionality, conformance and quality

**9. Documentation sign-off**

Documentation Lead + Technical Owners

Approve reviewed and audited documents

**10. Story audit and sign-off**

Audit Team + Story Lead

Enforce Definition of Done

**11. Epic and milestone verification**

Project Manager + QA + Audit

Verify combined outcomes and completion criteria

**12. Project closure**

Engineering Head + Project Manager

Final audit, approvals and lessons learned

# **24. Additional specification documents**

I would add the following documents to our Vyasa design before implementing these teams.

| Document                        | Purpose                                                |
| ------------------------------- | ------------------------------------------------------ |
| `project-management-team.md`    | Employees, authority and responsibilities              |
| `project-planning-workflows.md` | Project, milestone, epic and story planning            |
| `cross-team-consultation.md`    | Structured discussion and decision protocol            |
| `task-planning-contract.md`     | Development, QA, documentation and audit task creation |
| `sprint-planning.md`            | AI execution capacity and scheduling                   |
| `definition-of-ready.md`        | Planning readiness gates                               |
| `definition-of-done.md`         | Completion criteria at every level                     |
| `documentation-team.md`         | Documentation employees and expertise                  |
| `documentation-catalog.md`      | Required document categories and templates             |
| `documentation-workflows.md`    | Creation, review, audit and publication                |
| `documentation-quality.md`      | Quality dimensions and benchmarks                      |
| `ai-readability-standard.md`    | Documentation requirements for AI employees            |
| `documentation-signoff.md`      | Review authority and revision approvals                |
| `qa-team.md`                    | Independent quality assurance responsibilities         |
| `audit-team.md`                 | Independent process assurance                          |
| `signoff-authority.md`          | Approval hierarchy and evidence                        |
| `traceability-graph.md`         | Project, requirements, documents, code and tests       |
| `yojana-delivery-model.md`      | Work management entities, states and relationships     |

# **25. Final responsibility model**

I would now divide Vyasa into five major operational areas.

**1. Project Delivery Management**

Decides what work is required, coordinates teams, manages plans and delivery.

**2. Engineering and Development**

Implements frameworks and applications, improves security, design, architecture and maintenance.

**3. Documentation and Knowledge**

Produces accurate, actionable, reviewed and approved engineering knowledge.

**4. Quality Assurance**

Independently verifies behaviour, technical quality and acceptance criteria.

**5. Engineering Audit**

Independently verifies that approved processes, deliverables, evidence and completion gates are satisfied.

The most important principle is that **development completion is not project completion**.

A project is complete only when the intended capability has been delivered, verified, documented, audited and formally signed off at the appropriate levels.

These additional roles, workflows and Yojana capabilities are proposed specifications. Some overlap with your existing 21 virtual employees and current planning implementation, so we should reconcile the role catalog before creating new employees. I have also deliberately kept company-level management and Dhi integration outside this proposal.

With this structure, Vyasa can eventually operate as an autonomous engineering department, where Yojana manages the work, Samanvaya defines how employees collaborate, and Vyasa supplies the deterministic intelligence and evidence required for reliable engineering delivery.