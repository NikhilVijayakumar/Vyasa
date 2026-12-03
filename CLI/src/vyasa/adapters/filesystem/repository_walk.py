"""Find projects under one root without running anything.

A project is a directory with a ``.git`` entry, or with a recognized manifest (``pyproject.toml``,
``package.json``, ``Cargo.toml``, a ``.uproject``, ...). Git is optional for a manifest project; it
is looked for in the directory's immediate children too (Unreal keeps it in ``Source``). A folder
that is only a README and documentation is a project only if it has Git.

Files opened: ``.git`` pointer files (first kilobyte) and, when nested repositories are enabled,
a repository's ``.vyasaignore`` (at most 64 KiB). Behaviour is the same on every platform.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from vyasa.adapters.filesystem.git_config import read_remote
from vyasa.adapters.filesystem.profile_file import read_profile
from vyasa.adapters.filesystem.report_file import read_report_file
from vyasa.adapters.filesystem.ignore_file import read_ignore_file
from vyasa.adapters.filesystem.pruning import prune
from vyasa.domain.discovery import (
    ELIGIBLE,
    INACCESSIBLE,
    KIND_LINKED_WORKTREE,
    KIND_PROJECT,
    KIND_REPOSITORY,
    KIND_SUBMODULE,
    MALFORMED,
    SKIPPED_BY_POLICY,
    UNITY_FOLDERS,
    UNITY_VERSION_FILE,
    Candidate,
    DiscoveryOptions,
)
from vyasa.domain.git_remote import STATUS_UNAVAILABLE
from vyasa.domain.ignore import IgnoreRules
from vyasa.domain.report import ReportLimits

GIT = ".git"
POINTER_BYTES = 1024
GITDIR = "gitdir:"


@dataclass(frozen=True)
class Findings:
    repositories: tuple[Candidate, ...]
    issues: tuple[Candidate, ...]
    excluded: int
    ignore_problems: tuple[tuple[Path, str], ...] = ()


def classify_git_entry(directory: str, markers: tuple[str, ...] = (), limits: ReportLimits = ReportLimits()) -> Candidate:
    """Decide what the ``.git`` entry in ``directory`` is."""
    path = Path(directory)
    git = os.path.join(directory, GIT)
    if os.path.islink(git) or os.path.isjunction(git):
        return Candidate(path, SKIPPED_BY_POLICY, reason="git_link")
    if os.path.isdir(git):
        if os.path.isfile(os.path.join(git, "HEAD")):
            remote, status = read_remote(directory)
            return Candidate(
                path, ELIGIBLE, kind=KIND_REPOSITORY, markers=markers, git=".", remote=remote, remote_status=status,
                profile=read_profile(directory), report=read_report_file(directory, limits),
            )
        return Candidate(path, MALFORMED, reason="missing_head")
    try:
        with open(git, "rb") as pointer:
            head = pointer.read(POINTER_BYTES)
    except OSError:
        return Candidate(path, INACCESSIBLE, reason="unreadable_git_file")
    lines = head.decode("utf-8", errors="replace").splitlines()
    first = lines[0].strip() if lines else ""
    target = first[len(GITDIR):].strip() if first.startswith(GITDIR) else ""
    if not target:
        return Candidate(path, MALFORMED, reason="invalid_git_file")
    segments = [part for part in target.replace("\\", "/").split("/") if part]
    # Git writes <repo>/worktrees/<name> and <super>/.git/modules/<name>; a bare directory
    # called "modules" or "worktrees" elsewhere in the path proves nothing.
    kind = KIND_REPOSITORY
    if len(segments) >= 3 and segments[-2] == "worktrees" and segments[-3].endswith(GIT):
        kind = KIND_LINKED_WORKTREE
    elif any(a == GIT and b == "modules" for a, b in zip(segments, segments[1:])):
        kind = KIND_SUBMODULE
    return Candidate(
        path, ELIGIBLE, kind=kind, markers=markers, git=".", remote_status=STATUS_UNAVAILABLE,
        profile=read_profile(directory), report=read_report_file(directory, limits),
    )


def _markers(filenames: list[str], options: DiscoveryOptions, dirpath: str = "", dirnames: list[str] = ()) -> tuple[str, ...]:
    names = {name.casefold() for name in options.markers}
    found = [f for f in filenames if f.casefold() in names or f.casefold().endswith(options.marker_suffixes)]
    unity = _unity(dirpath, dirnames)
    return tuple(sorted([*found, *([unity] if unity else [])]))


def _unity(dirpath: str, dirnames: list[str]) -> str | None:
    """The Unity version file when both Unity folders are here and the file exists: names plus one existence check, nothing is opened."""
    lowered = {name.casefold(): name for name in dirnames}
    if not all(folder in lowered for folder in UNITY_FOLDERS):
        return None
    return UNITY_VERSION_FILE if os.path.isfile(os.path.join(dirpath, lowered[UNITY_FOLDERS[1]], "ProjectVersion.txt")) else None


def _child_git(dirpath: str, dirnames: list[str], excluded: set[str]) -> str | None:
    """The immediate child directory holding a valid ``.git``, if any (Unreal: ``Source``)."""
    for name in sorted(dirnames):
        full = os.path.join(dirpath, name)
        if name.casefold() in excluded or os.path.islink(full) or os.path.isjunction(full):
            continue
        if os.path.lexists(os.path.join(full, GIT)) and classify_git_entry(full).outcome == ELIGIBLE:
            return name
    return None


def find_repositories(root: Path | str, options: DiscoveryOptions) -> Findings:
    """Walk ``root`` in sorted order and recognize projects.

    A recognized project is a boundary and is not entered, unless ``options.descend_into_repositories``
    is set; then projects inside it are found too, and each repository's ignore rules apply to
    everything below it.
    """
    top = os.fspath(root)
    excluded = {name.casefold() for name in options.exclusions}
    projects: list[Candidate] = []
    issues: list[Candidate] = []
    ignore_problems: list[tuple[Path, str]] = []
    excluded_count = 0
    # directory -> (repository directory, rules) pairs that apply to it
    active: dict[str, tuple[tuple[str, IgnoreRules], ...]] = {}

    def unreadable(error: OSError) -> None:
        issues.append(Candidate(Path(error.filename or top), INACCESSIBLE, reason="unreadable_directory"))

    for dirpath, dirnames, filenames in os.walk(top, topdown=True, onerror=unreadable, followlinks=False):
        inherited = active.pop(dirpath, ())
        markers = _markers(filenames, options, dirpath, dirnames)
        found: Candidate | None = None
        if GIT in dirnames or GIT in filenames:
            found = classify_git_entry(dirpath, markers, options.report_limits)
            (projects if found.outcome == ELIGIBLE else issues).append(found)
        elif markers:
            git_child = _child_git(dirpath, dirnames, excluded)
            remote, status = read_remote(os.path.join(dirpath, git_child)) if git_child else (None, None)
            found = Candidate(
                Path(dirpath), ELIGIBLE, kind=KIND_PROJECT, markers=markers, git=git_child,
                remote=remote, remote_status=status, profile=read_profile(dirpath),
                report=read_report_file(dirpath, options.report_limits),
            )
            projects.append(found)

        if found is not None:
            if not options.descend_into_repositories:
                dirnames[:] = []  # a project is a boundary: recognize it, do not enter it
                continue
            if found.outcome == ELIGIBLE:
                rules, problems = read_ignore_file(dirpath)
                ignore_problems.extend((Path(dirpath), message) for message in problems)
                if rules is not None:
                    inherited = (*inherited, (dirpath, rules))

        pruned = prune(dirpath, [name for name in dirnames if name != GIT], excluded)
        excluded_count += pruned.excluded
        issues.extend(Candidate(Path(dirpath, name), SKIPPED_BY_POLICY, reason="symlink") for name in pruned.linked)

        kept = []
        for name in pruned.kept:
            child = Path(dirpath, name)
            if any(rules.matches(child.relative_to(base).as_posix()) for base, rules in inherited):
                excluded_count += 1
            else:
                kept.append(name)

        if len(Path(dirpath).relative_to(top).parts) >= options.max_depth:
            issues.extend(Candidate(Path(dirpath, name), SKIPPED_BY_POLICY, reason="max_depth") for name in kept)
            kept = []
        for name in kept:
            active[os.path.join(dirpath, name)] = inherited
        dirnames[:] = kept

    return Findings(tuple(projects), tuple(issues), excluded_count, tuple(ignore_problems))
