# Tasks: be-cli-build-and-install

Depends on `be-adhara-cli-runtime` (the package must run under `python -m vyasa`).

## Prerequisites

- [ ] 1.1 Write the knowledge decision; confirm the open questions with the owner.

## Vertical slices

- [ ] 2.1 `scripts/build.py --only cli --dev` builds the layout and launcher; test with `--skip-deps` in a temp target.
- [ ] 2.2 Framework install into `runtime/`; the self-check runs `vyasa-cli version`.
- [ ] 2.3 Rebuild preservation test (`config/`, `data/`); atomic `app/` swap.
- [ ] 2.4 `--only ui` and `all` delegation to the UI build once `ui-cli-bridge` provides it.
- [ ] 2.5 Remove `build_mcp.py`, `VYASA_MCP_OUT` and the `build` extra; update `docs/setup.md` and `.env.example`.

## Verification and closeout

- [ ] 3.1 Clean-path run of the built launcher; all verifier scripts and pytest green.
- [ ] 3.2 neat-freak closeout; archive replaces the `standalone-build` capability.
