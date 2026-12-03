"""scripts/build.py: the CLI product folder, built without installing anything (--skip-deps)."""

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "build.py"
spec = importlib.util.spec_from_file_location("vyasa_build", SCRIPT)
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


def product(tmp_path):
    return tmp_path / "Vyasa" / "Vyasa-CLI"


def test_layout_has_the_app_config_data_and_a_launcher(tmp_path):
    assert build.build_cli(tmp_path, skip_deps=True) == 0
    cli = product(tmp_path)
    assert (cli / "app" / "vyasa" / "__init__.py").is_file()
    assert not list((cli / "app").rglob("__pycache__"))
    assert (cli / "config" / ".env").is_file()
    assert (cli / "data").is_dir() and not (cli / "data" / "config.toml").exists()  # no workspace roots are seeded
    assert (cli / build.LAUNCHER_NAME).is_file() and not (cli / "app.new").exists()
    info = json.loads((cli / "app" / "build.json").read_text(encoding="utf-8"))
    assert info["version"] == build.project()["version"]


def test_launcher_points_at_app_runtime_and_data(tmp_path):
    build.build_cli(tmp_path, skip_deps=True)
    text = (product(tmp_path) / build.LAUNCHER_NAME).read_text(encoding="utf-8")
    assert "app" in text and "runtime" in text and "VYASA_HOME" in text and "-m vyasa" in text


def test_rebuild_replaces_the_app_and_keeps_config_and_data(tmp_path):
    build.build_cli(tmp_path, skip_deps=True)
    cli = product(tmp_path)
    (cli / "app" / "stale.txt").write_text("old", encoding="utf-8")
    (cli / "config" / ".env").write_bytes(b"VYASA_HOME=mine")
    (cli / "data" / "config.toml").write_bytes(b"mine")
    (cli / "data" / "index.sqlite3").write_bytes(b"index")
    assert build.build_cli(tmp_path, skip_deps=True) == 0
    assert not (cli / "app" / "stale.txt").exists()
    assert (cli / "config" / ".env").read_bytes() == b"VYASA_HOME=mine"
    assert (cli / "data" / "config.toml").read_bytes() == b"mine"
    assert (cli / "data" / "index.sqlite3").read_bytes() == b"index"


def test_no_target_builds_nothing_and_names_the_variable(tmp_path, monkeypatch, capsys):
    monkeypatch.delenv("VYASA_BUILD_PATH", raising=False)
    monkeypatch.setattr(build, "load_env", lambda: None)
    assert build.main(["--only", "cli"]) == 2
    assert "VYASA_BUILD_PATH" in capsys.readouterr().err


def test_dev_build_uses_the_dev_path_and_leaves_the_release_path_alone(tmp_path, monkeypatch):
    dev, release = tmp_path / "dev", tmp_path / "release"
    monkeypatch.setenv("VYASA_DEV_PATH", str(dev))
    monkeypatch.setenv("VYASA_BUILD_PATH", str(release))
    monkeypatch.setattr(build, "load_env", lambda: None)
    assert build.main(["--only", "cli", "--dev", "--skip-deps"]) == 0
    assert (dev / "Vyasa" / "Vyasa-CLI" / "app").is_dir() and not release.exists()


def test_the_built_app_reads_its_settings_file(tmp_path):
    from vyasa.adapters.sqlite.database import open_index

    build.build_cli(tmp_path, skip_deps=True)
    cli = product(tmp_path)
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    open_index(elsewhere / "index.sqlite3").close()
    (cli / "config" / ".env").write_text("VYASA_HOME=" + str(elsewhere) + "\n", encoding="utf-8")
    env = {**os.environ, "PYTHONPATH": str(cli / "app"), "VYASA_CLI_HOME": str(cli) + os.sep}
    env.pop("VYASA_HOME", None)
    # `query status` succeeds only if the setting was read: the index exists nowhere else
    result = subprocess.run([sys.executable, "-m", "vyasa", "query", "status"], env=env, capture_output=True, text=True, cwd=tmp_path)
    assert result.returncode == 0 and json.loads(result.stdout)["schema_version"] == "1"


@pytest.mark.skipif(os.environ.get("VYASA_BUILD_INSTALL") != "1", reason="installs the framework from the package index; set VYASA_BUILD_INSTALL=1")
def test_full_build_installs_the_framework_and_the_launcher_answers(tmp_path):
    assert build.build_cli(tmp_path) == 0
    result = subprocess.run([str(product(tmp_path) / build.LAUNCHER_NAME), "version"], capture_output=True, text=True, cwd=tmp_path.parent)
    assert result.returncode == 0 and result.stdout.strip() == build.project()["version"]
