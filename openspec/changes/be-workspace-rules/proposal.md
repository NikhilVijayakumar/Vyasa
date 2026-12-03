# Change Proposal: be-workspace-rules

- **Change ID:** `be-workspace-rules` — branch `feature/workspace-agent-evaluation` (roadmap phase P1)
- **Requirement package:** `docs/requirements/repo-analysis/requirement.md`, sections 3 and 3c

## Why

The dashboard judges repositories only by fixed rules over indexed facts. The owner wants each workspace to carry its own extra rules that need judgement, drafted with an agent's help, reviewed and approved as a visible workflow, and then evaluated for every repository by a coding agent, with results next to the built-in rules.

## What Changes

- **workspace-rules** (new): per-workspace **workflow rules** stored as OKF markdown (`type: Rule`) in the data folder; each has ordered steps (agent task + skill).
- **Approval**: a rule runs only when approved; approval is bound to the hash of the exact rule text, so any edit withdraws it. Stored in the index database.
- **Authoring by an agent**: an *author* run hands the agent a description and takes back a draft rule through the command line; the draft is saved unapproved.
- **Plan then run**: `rule.run.plan` reports repositories × rules, the agent and how many would be skipped as fresh; `rule.run.start` needs that plan. Runs go one repository at a time, can be cancelled, and the agent reads its task with `vyasa rule task <run>` and hands back with `vyasa rule submit <run>`.
- **Results**: verdict `pass`/`fail`/`unknown`, optional score, bounded findings with evidence; stored in the index (migration `0019`), labelled agent-made, never human-verified, stale after later repository activity.
- Actions `rule.*`, CLI `vyasa rule ...`, capability `workspace_rules`.
- Excluded: any UI (change `ui-workspace-rules`), moving the built-in facts rules to the backend, starting agents (the UI opens the agent terminal), running agents headless, writing into any workspace or repository, synchronizing rules or results.

## Knowledge References

- `knowledge/concepts/workspace-rules.md` (new)
- `knowledge/concepts/untrusted-content.md`, `explicit-operations.md`, `field-ownership.md`, `freshness-and-staleness.md`, `repository-analysis-facts.md`

## Risks

- A malicious repository can try to steer the agent (prompt injection): the agent runs under its own permission prompts, its answer is untrusted, bounded and only advisory, and no result changes any repository or fact.
- Agent runs cost tokens and send repository content to a model: nothing runs without a confirmed plan that names the agent and the counts.
- Agents may submit nonsense or never submit: a run is closed after one submission or cancelled; an unsubmitted run stays visible as unfinished and never becomes a pass.
- A rule edited during a run: the run keeps the hash it started with; its result is marked as made under an older version.

## Open Questions

None blocking. Headless agent runs are a possible later change; the interactive terminal is the owner's decision in section 3.
