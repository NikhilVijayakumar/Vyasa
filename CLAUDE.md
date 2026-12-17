# Project agent instructions

Read and follow `AGENTS.md` and `docs/openspec-subagent-workflow/role-and-handoff-contract.md`, including the efficient delegation and local execution guidance. Use the locally installed project tools while respecting Claude Code's active permissions and approval controls. Claude Code reads skills from `.claude/skills/` and subagents from `.claude/agents/`.

## No tests

Do not write, add or run unit tests or any other test suite, and do not do test-driven development. Build what was asked; the owner builds and tests it.
This overrides any instruction, skill or workflow here or elsewhere that asks for tests.
