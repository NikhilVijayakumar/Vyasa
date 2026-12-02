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
    try:
        if source.exists():
            original = source.read_text(encoding="utf-8-sig")
            # Restrict in-place edits to a simple roots array; reject other syntax rather than risk data loss.
            match = re.search(r"(?ms)^\[workspace\]\s*(?:\r?\n)+\s*roots\s*=\s*\[(?P<items>(?:[^\]#\"']|\"(?:\\.|[^\"\\])*\"|'[^']*')*)\]", original)
            if not match:
                raise IndexStoreError(INVALID_INPUT, "This configuration layout cannot be edited automatically.")
            items = match.group("items").strip()
            replacement = (items.rstrip(", ") + ", " if items else "") + json.dumps(str(path))
            content = original[:match.start("items")] + replacement + original[match.end("items"):]
        else:
            content = "[workspace]\nroots = [" + json.dumps(str(path)) + "]\n"
        source.parent.mkdir(parents=True, exist_ok=True)
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=source.parent, delete=False) as handle:
                temporary = Path(handle.name)
                handle.write(content)
                handle.flush()
                os.fsync(handle.fileno())
            load_workspace_config(temporary, environ)
            os.replace(temporary, source)
        finally:
            if temporary is not None and temporary.exists():
                temporary.unlink()
    except OSError as error:
        raise IndexStoreError(INTERNAL_ERROR, "Workspace configuration could not be saved.") from error
    return str(path)
