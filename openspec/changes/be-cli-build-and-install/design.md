# Design: be-cli-build-and-install

## Scope and boundaries

A single script modeled on `ChitraKathaSutra/scripts/build.py`: copy `src/vyasa` to `app/`, create `runtime/` with
`python -m venv`, `pip install nikhi-adhara-sutra`, write the launcher, create config and data once.
`scripts/build_mcp.py` and its tests are replaced. The UI part is invoked here, not implemented.

## Flow and failure handling

Resolve target, build `app/` in a temporary folder, ensure `runtime/`, install the framework, write the launcher, swap
`app/` in last, seed config and data if absent, then self-check (`vyasa-cli version`). Any failed step stops the build
and leaves `config/` and `data/` untouched.

## Quality attributes

Reproducibility (pinned range), safety (never touch `data/`), testability (a unit test builds into a temp target with
`--skip-deps` and checks layout and preservation; a slow test installs the framework).
