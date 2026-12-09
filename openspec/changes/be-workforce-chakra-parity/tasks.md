# Implementation Tasks: be-workforce-chakra-parity

- **OpenSpec Change ID:** `be-workforce-chakra-parity`
- **Status:** Implemented (56 tests passing)

## 1. Migration & Domain Parity
- [x] 1.1 Add migration `0024_workforce_chakra_parity.sql` and migration-chain test from `0023`.
- [x] 1.2 Extend `domain/workforce.py` (`retry_max`, `reviewer_role_id`, `validation_rules`), `domain/workforce_plan.py` (`human` assignments), and `domain/workforce_brief.py` (`model`, `tokens_in`, `tokens_out`).

## 2. Application Services
- [x] 2.1 Update `workforce_briefs.py` for `attempt`, `model`, `tokens_in`, `tokens_out`, and `"human"` assignees.
- [x] 2.2 Implement `application/workforce_sprints.py` (`create`, `list`, `start`, `close` with `carry_to`, `plan_task`, `timesheet_report`, `sprint_report`).

## 3. Wiring, CLI & Verification
- [x] 3.1 Register `workforce_chakra_parity: 1`, actions, and `vyasa workforce sprint|report ...` CLI subcommands.
- [x] 3.2 Add `CLI/tests/test_workforce_chakra_parity.py` covering all scenarios, run full workforce + rules pytest suite, and run `openspec validate be-workforce-chakra-parity --strict`.
