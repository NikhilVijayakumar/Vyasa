"""Explicit, conservative edits to configured workspace roots."""
import json
import os
import re
import tempfile
from pathlib import Path

from vyasa.application.configuration.workspace import data_directory, load_workspace_config, check_root
from vyasa.domain.index import INVALID_INPUT, INTERNAL_ERROR, IndexStoreError
from vyasa.domain.workspace_config import NotConfigured


def add_workspace(environ, root):
    path = Path(root)
    if not path.is_absolute() or check_root(path) != "accessible":
        raise IndexStoreError(INVALID_INPUT, "Choose an accessible absolute directory.")
    path = Path(os.path.normpath(path))
    config = load_workspace_config(None, environ)
    source = Path(environ.get("VYASA_CONFIG") or data_directory(environ) / "config.toml")
    existing = () if isinstance(config, NotConfigured) else config.roots
    key = Path(os.path.normcase(str(path)))
    for item in existing:
        other = Path(os.path.normcase(str(item)))
        if key == other or key.is_relative_to(other) or other.is_relative_to(key):
            raise IndexStoreError(INVALID_INPUT, "Workspace roots cannot overlap.")
    if source.exists():
        def edit(items):
            return (items.rstrip(", ") + ", " if items else "") + json.dumps(str(path))
        _rewrite_roots(environ, source, edit)
    else:
        _write(environ, source, "[workspace]\nroots = [" + json.dumps(str(path)) + "]\n")
    return str(path)


_ITEM = re.compile(r"\"(?:\\.|[^\"\\])*\"|'[^']*'")


def remove_workspace(environ, root):
    """Drop one root from config.toml. Only the list entry goes: the folder, index rows and settings stay."""
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(INVALID_INPUT, "The workspace is not a configured root.")
    key = os.path.normcase(os.path.normpath(root))
    target = next((r for r in config.roots if os.path.normcase(os.path.normpath(str(r))) == key), None)
    if target is None:
        raise IndexStoreError(INVALID_INPUT, "The workspace is not a configured root.")
    source = Path(environ.get("VYASA_CONFIG") or data_directory(environ) / "config.toml")

    def same(token):
        value = json.loads(token) if token[0] == '"' else token[1:-1]
        return os.path.normcase(os.path.normpath(os.path.expanduser(value))) == os.path.normcase(os.path.normpath(str(target)))

    def edit(items):
        # ponytail: comments inside the array are dropped; the layout check already rejects '#'.
        return ", ".join(t for t in _ITEM.findall(items) if not same(t))
    _rewrite_roots(environ, source, edit, allow_empty=True)
    return str(target)


def _rewrite_roots(environ, source, edit, allow_empty=False):
    try:
        original = source.read_text(encoding="utf-8-sig")
        # Restrict in-place edits to a simple roots array; reject other syntax rather than risk data loss.
        match = re.search(r"(?ms)^\[workspace\]\s*(?:\r?\n)+\s*roots\s*=\s*\[(?P<items>(?:[^\]#\"']|\"(?:\\.|[^\"\\])*\"|'[^']*')*)\]", original)
        if not match:
            raise IndexStoreError(INVALID_INPUT, "This configuration layout cannot be edited automatically.")
        replacement = edit(match.group("items").strip())
        _write(environ, source, original[:match.start("items")] + replacement + original[match.end("items"):], allow_empty)
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, "Workspace configuration could not be saved.") from error


def _write(environ, source, content, allow_empty=False):
    try:
        source.parent.mkdir(parents=True, exist_ok=True)
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=source.parent, delete=False) as handle:
                temporary = Path(handle.name)
                handle.write(content)
                handle.flush()
                os.fsync(handle.fileno())
            if not allow_empty:
                load_workspace_config(temporary, environ)
            os.replace(temporary, source)
        finally:
            if temporary is not None and temporary.exists():
                temporary.unlink()
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, "Workspace configuration could not be saved.") from error
