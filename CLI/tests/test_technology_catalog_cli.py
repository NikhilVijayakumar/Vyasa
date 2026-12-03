import io
import json

from vyasa.adapters.cli.main import main
from vyasa.application.scanning.frameworks import default_registry


def test_catalog_matches_registry_without_index(tmp_path):
    out, err = io.StringIO(), io.StringIO()
    code = main(["query", "technologies"], {"VYASA_HOME": str(tmp_path)}, out, err)
    assert code == 0 and not err.getvalue()
    data = json.loads(out.getvalue())["data"]
    registry = default_registry()
    assert data["registry_version"] == registry.version
    assert {entry["key"] for entry in data["technologies"]} == set(registry.keys())
    assert data["technologies"] == sorted(data["technologies"], key=lambda e: (e["name"].casefold(), e["key"]))
    assert all(set(entry) == {"key", "name", "category", "ecosystem", "stack", "detected_by"} for entry in data["technologies"])
    by = {e["key"]: e for e in data["technologies"]}
    assert by["fastapi"]["stack"] is True and by["pydantic"]["stack"] is False and by["godot"]["detected_by"] == ["file"] and by["react"]["detected_by"] == ["dependency"]
    assert not (tmp_path / "index.sqlite3").exists()
