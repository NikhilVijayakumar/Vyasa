# Change Proposal: be-workforce-chakra-parity

- **Change ID:** `be-workforce-chakra-parity` — branch `feature/be-workforce-chakra-parity` (roadmap phase P4)
- **Depends on:** `be-workforce-definitions`, `be-workforce-employees`, `be-workforce-planning`, `be-workforce-briefs`, `be-workforce-portfolio`
- **Related changes:** `be-workforce-chakra-bundle`, `be-workforce-chakra-sync`

## Why

Inspecting `Chakra` (`dharma.sqlite`), `Samanvaya`, `Yojana`, and `Kaala` showed four concrete gaps between Vyasa's local workforce layer and the Chakra suite:
1. `workforce_runs` tracks only `harness`, `elapsed_ms`, and total `tokens`, whereas Chakra `WorkLog` tracks `model`, `tokens_in`, `tokens_out`, `attempt`, and `duration_s` (and rolls AI time into `TimeLog` hours).
2. `workforce.project.plan` blocks if any workflow step has no active AI employee, preventing a shared human-and-AI workflow where a step (such as spec approval or release sign-off) is assigned to `"human"`.
3. `workforce_tasks` and `TaskTemplate` lack optional Yojana/Kaala planning fields (`estimate_h`, `priority`, `sprint_id`, and `retry_max`, `reviewer_role_id`, `validation_rules`) and sprint lifecycle (`workforce_sprints`).
4. Vyasa lacks a read-only timesheet and sprint summary matching Kaala's `report.timesheet` and `report.sprint`.

## What Changes

- **workforce-chakra-parity** (new capability `workforce_chakra_parity: 1`):
  - **Run telemetry parity:** Extend `workforce_runs` (migration `0024`) with `model`, `tokens_in`, `tokens_out`, `attempt`, and derived `duration_s` (`elapsed_ms / 1000.0`).
  - **Human + AI assignment:** Allow `"human"` (or `"human:<label>"`) as an explicit step assignment in `workforce.project.plan` and `workforce.run.start` (for human-executed steps), without creating a fake AI employee record.
  - **Task template & sprint parity:** Add optional `retry_max`, `reviewer_role_id`, `validation_rules` to `TaskTemplate`; add `workforce_sprints` and optional `estimate_h`, `priority`, `sprint_id` on `workforce_tasks` with `workforce.sprint.create|list|start|close` and `workforce.task.plan`.
  - **Timesheet & sprint reports:** Add read-only `workforce.report.timesheet` (`group_by: person | task | sprint`) and `workforce.report.sprint` aggregating logged hours (`elapsed_ms / 3600000`) and tokens (`tokens_in`, `tokens_out`, `tokens`) for both human and AI work.

Excluded: Chakra bundle export/import (`be-workforce-chakra-bundle`) and live Chakra IPC sync (`be-workforce-chakra-sync`).

## Knowledge References

- `knowledge/concepts/local-workforce.md` — local workforce model and Chakra design reference
- `knowledge/decisions/local-workforce-phase.md` — local-first, no required Chakra login or service
- `knowledge/concepts/field-ownership.md` — workforce owns its local state only
- `knowledge/concepts/explicit-operations.md` — explicit plan, start, submit, and report queries
- `knowledge/decisions/agent-results-are-untrusted-and-handed-back-by-cli.md` — untrusted run submissions

## Risks

- Backward compatibility with `0021`–`0023` indexes: all new columns on `workforce_runs` and `workforce_tasks` are nullable or defaulted; older indexes continue to read cleanly.
- Conflating `0` with unknown (`null`): `tokens_in`, `tokens_out`, and `elapsed_ms` must keep `null` distinct from `0`.
