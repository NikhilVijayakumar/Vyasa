"""``python -m vyasa``: the command line. A built install keeps its settings in ``config/.env`` beside ``app/``."""

import os
from pathlib import Path

from vyasa.adapters.cli.main import run


def load_settings(environ=os.environ) -> None:
    """Read KEY=VALUE lines from <VYASA_CLI_HOME>/config/.env; variables already set win."""
    home = environ.get("VYASA_CLI_HOME")
    env = Path(home) / "config" / ".env" if home else None
    if env is not None and env.is_file():
        for line in env.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and key.strip() and not key.lstrip().startswith("#"):
                environ.setdefault(key.strip(), value.strip().strip("\"'"))


if __name__ == "__main__":
    load_settings()
    run()
