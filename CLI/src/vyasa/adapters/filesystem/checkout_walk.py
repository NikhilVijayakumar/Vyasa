"""Bounded, link-safe listing of the file names in one checkout.

Only directory and file names are read; no file is opened and no path is returned.
The behaviour is the same on every platform: ``os.path.isjunction`` is False off Windows.
"""

from __future__ import annotations

import os
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from pathlib import Path

from vyasa.adapters.filesystem.pruning import prune
from vyasa.domain.file_composition import WalkLimits
from vyasa.domain.ignore import IgnoreRules


@dataclass(frozen=True)
class WalkResult:
    names: tuple[str, ...]
    stopped_by: str | None
    files: tuple[str, ...] = ()  # the same files as ``names``, as relative POSIX paths
    directories: tuple[str, ...] = ()  # relative POSIX paths of directories found
    newest: float | None = None  # newest file modification time (epoch seconds), times in the future ignored


def walk_checkout(
    root: Path | str,
    limits: WalkLimits,
    exclusions: Iterable[str],
    clock: Callable[[], float] = time.monotonic,
    ignore: IgnoreRules | None = None,
) -> WalkResult:
    """List file names under ``root`` within ``limits``.

    Directory symlinks and junctions are never entered. Directories whose name
    matches ``exclusions`` (case-insensitively) are skipped, except the root.
    Names are visited in sorted order so a partial result is repeatable.
    """
    top = os.fspath(root)
    excluded = {name.casefold() for name in exclusions}
    started = clock()
    names: list[str] = []
    files: list[str] = []
    directories: list[str] = []
    entries = 0
    cause: str | None = None
    newest: float | None = None
    ceiling = time.time() + 86_400  # a modification time more than a day ahead is a clock error, not activity

    def first(reason: str) -> None:
        nonlocal cause
        if cause is None:
            cause = reason

    def unreadable(_error: OSError) -> None:
        first("unreadable")

    for dirpath, dirnames, filenames in os.walk(top, topdown=True, onerror=unreadable, followlinks=False):
        if clock() - started > limits.max_seconds:
            first("time")
            break

        kept = prune(dirpath, dirnames, excluded).kept
        if ignore is not None:
            kept = [name for name in kept if not ignore.matches(Path(dirpath, name).relative_to(top).as_posix())]

        relative = Path(dirpath).relative_to(top)
        prefix = "" if not relative.parts else relative.as_posix() + "/"
        listed = kept
        depth = len(relative.parts)
        if kept and depth >= limits.max_depth:
            first("depth")
            kept = []
        dirnames[:] = kept

        over = False
        for name in sorted(filenames):
            entries += 1
            if entries > limits.max_entries:
                over = True
                break
            names.append(name)
            files.append(prefix + name)
            try:
                changed = os.lstat(os.path.join(dirpath, name)).st_mtime  # lstat: a link is not followed
            except OSError:
                changed = None
            if changed is not None and changed <= ceiling and (newest is None or changed > newest):
                newest = changed
        entries += len(kept)
        if over or entries > limits.max_entries:
            first("entries")
            break
        directories.extend(prefix + name for name in listed)

    return WalkResult(names=tuple(names), stopped_by=cause, files=tuple(files), directories=tuple(directories), newest=newest)
