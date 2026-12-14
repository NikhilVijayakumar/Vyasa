"""Read the text of chosen files of a repository. Nothing is executed and links are not followed."""
from __future__ import annotations

import os
from collections.abc import Callable
from pathlib import Path

MAX_FILE = 1024 * 1024
SKIP_DIRS = {".git", "node_modules", "dist", "out", "build", ".venv", "venv", "__pycache__"}


def read_files(root: Path, wanted: Callable[[str], bool]) -> tuple[dict[str, str], list[str]]:
    """({relative path: text}, paths that were wanted but too large or unreadable)."""
    files, skipped = {}, []
    for folder, folders, names in os.walk(root):
        folders[:] = [name for name in folders if name not in SKIP_DIRS]
        for name in names:
            path = Path(folder, name)
            relative = path.relative_to(root).as_posix()
            if path.is_symlink() or not wanted(relative):
                continue
            try:
                if path.stat().st_size > MAX_FILE:
                    skipped.append(relative)
                    continue
                files[relative] = path.read_text(encoding="utf-8", errors="replace")
            except OSError:
                skipped.append(relative)
    return files, skipped
