# Architecture Decision: be-cli-build-and-install

Status: Proposed. Decision: ship the CLI as source plus its own Python runtime, not a frozen executable. Recorded as
the knowledge decision `knowledge/decisions/cli-ships-with-own-python-runtime.md` (task 1.1).

Alternatives: PyInstaller one-folder (current; rejected: no in-place update, opaque to `adhara doctor`, blocks
framework upgrades); system Python (rejected: not reproducible for the installer). Consequence: the installer carries a
Python runtime (size) in exchange for updates that replace only `app/`.
