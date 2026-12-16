"""Where each product's repository is: `repos.env`, else `repos.env.example`, with paths relative to the folder holding the file.

A build writes the resolved paths into `data/repos.env` inside the package, so an installed app needs no setup.
"""
from __future__ import annotations

from collections.abc import Mapping
from pathlib import Path

BUILT = Path(__file__).resolve().parents[1] / "data" / "repos.env"
SOURCE = Path(__file__).resolve().parents[4]  # the Vyasa repository, when run from source


def read(file: Path) -> dict[str, Path]:
    """product -> folder, for the lines `product=path`. Relative paths start at the file's own folder."""
    found = {}
    for line in file.read_text(encoding="utf-8").splitlines():
        name, sign, value = line.strip().partition("=")
        value = value.strip().strip("\"'")
        if sign and value and not name.startswith("#"):
            found[name.strip().lower()] = (file.parent / value).resolve()
    return found


def paths(environ: Mapping[str, str]) -> dict[str, Path]:
    named = environ.get("VYASA_REPOS_FILE")
    for file in [Path(named)] if named else [BUILT, SOURCE / "repos.env", SOURCE / "repos.env.example"]:
        if file.is_file():
            return read(file)
    return {}
