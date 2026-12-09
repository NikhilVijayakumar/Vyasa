# Design: be-workforce-chakra-parity

## Overview
Extends the Phase 4 local workforce tables and operations (`0021`–`0023`) with additive migration `0024` so Vyasa captures the same telemetry (`model`, `tokens_in`, `tokens_out`, `attempt`), human-in-the-loop assignments, sprint lifecycle, and timesheet/sprint rollups as Chakra/Samanvaya/Yojana/Kaala.

## Architecture
- `domain/workforce.py`: optional `retry_max`, `reviewer_role_id`, `validation_rules` in `validate_task`.
- `domain/workforce_plan.py`: accept `"human"` / `"human:<label>"` in `resolve_plan` without requiring an `employees/*.md` file.
- `domain/workforce_brief.py`: validate `model`, `tokens_in`, `tokens_out` in `validate_submission`.
- `application/workforce_briefs.py`: compute `attempt = previous_runs + 1` in `start_run`; persist `model`, `tokens_in`, `tokens_out` in `submit_run`; allow `"human"` assignee in `brief_task` and `start_run`.
- `application/workforce_sprints.py`: sprint CRUD (`create`, `list`, `start`, `close` with rollover), `plan_task_to_sprint`, and read-only `timesheet_report` / `sprint_report`.
- `operations.py`, `app.py`, `workforce_command.py`: register `workforce_chakra_parity: 1` and CLI `sprint` / `report` subcommands.
