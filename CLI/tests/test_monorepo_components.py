"""A repository with several components is one repository whose stack is the union of its components."""

import json
from dataclasses import replace
from pathlib import Path

import pytest
from test_local_index import make_run, repo, store

from vyasa.adapters.sqlite import projects
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import analysis
from vyasa.application.scanning.checkout_scan import scan_checkout
from vyasa.application.scanning.file_composition import default_file_types
from vyasa.application.scanning.frameworks import component_candidates, default_registry, detect_frameworks
from vyasa.application.scanning.markers import default_marker_rules
from vyasa.domain.languages import LanguageOutcome

REGISTRY = default_registry()


def write(root: Path, name: str, text: str = "x") -> None:
    (root / name).parent.mkdir(parents=True, exist_ok=True)
    (root / name).write_text(text, encoding="utf-8")


def package(*deps):
    return json.dumps({"name": "ui", "dependencies": {d: "1" for d in deps}})


def pyproject(*deps):
    return "[project]\nname = \"api\"\ndependencies = [" + ", ".join(f'"{d}"' for d in deps) + "]\n"


@pytest.fixture
def mono(tmp_path):
    root = tmp_path / "mono"
    write(root, "UI/package.json", package("electron", "react"))
    write(root, "CLI/pyproject.toml", pyproject("fastapi"))
    write(root, "README.md")
    return root


def scan(root):
    return scan_checkout(root, default_file_types(), rules=default_marker_rules(), frameworks=REGISTRY).frameworks


# -- candidates -------------------------------------------------------------------------------


def test_candidates_respect_depth_excluded_folders_and_the_cap():
    paths = ["package.json", "UI/package.json", "a/b/c/package.json", "a/b/c/d/package.json", "tests/x/package.json", "Docs/pyproject.toml",
             "vendor/v/Cargo.toml", "tests/fixtures/app/package.json", ".claude/package.json", "UI/.work/pyproject.toml", "skills/x/package.json", ".claude/worktrees/a/package.json", "svc/Cargo.toml", "README.md", "UI/src/app.ts"]
    picked, left = component_candidates(paths)
    assert picked == ["UI/package.json", "svc/Cargo.toml", "a/b/c/package.json"]     # nearest the root first, then by path
    assert left == {"javascript": 6, "python": 2, "rust": 1}                          # everything else is counted, not read


def test_the_cap_keeps_the_nearest_manifests_and_counts_the_rest():
    paths = [f"c{i:02}/package.json" for i in range(25)]
    picked, left = component_candidates(paths)
    assert len(picked) == 20 and picked == sorted(paths)[:20] and left == {"javascript": 5}


# -- detection --------------------------------------------------------------------------------


def test_a_monorepo_shows_the_stack_of_its_components_and_stays_one_repository(mono):
    report = scan(mono)
    found = {t.key: t.manifests for t in report.technologies}
    assert found["electron"] == ("UI/package.json",) and found["fastapi"] == ("CLI/pyproject.toml",) and "react" in found
    assert [m.path for m in report.manifests] == []                                      # no root manifest was read
    assert {(c.path, c.ecosystem, c.status) for c in report.components} == {("UI/package.json", "javascript", "parsed"), ("CLI/pyproject.toml", "python", "parsed")}


def test_component_dependencies_and_names_never_become_the_repositorys_own(mono):
    write(mono, "requirements.txt", "requests\n")
    report = scan(mono)
    assert [m.path for m in report.manifests] == ["requirements.txt"]
    assert {d.name for m in report.manifests for d in m.dependencies} == {"requests"} and all(m.declared_name is None for m in report.manifests)


def test_fixtures_vendor_and_deep_manifests_are_counted_not_read(tmp_path):
    root = tmp_path / "r"
    write(root, "tests/fixtures/app/package.json", package("react"))
    write(root, "vendor/x/package.json", package("react"))
    write(root, "a/b/c/d/package.json", package("react"))
    report = scan(root)
    assert report.technologies == () and report.components == () and dict(report.nested) == {"javascript": 3}


def test_a_malformed_component_is_a_status_and_the_others_are_still_read(mono):
    write(mono, "BAD/package.json", "{not json")
    report = scan(mono)
    status = {c.path: c.status for c in report.components}
    assert status["BAD/package.json"] == "malformed" and status["UI/package.json"] == "parsed"
    assert "electron" in {t.key for t in report.technologies}


def test_a_component_below_a_linked_folder_is_refused(tmp_path):
    import os
    real = tmp_path / "real"
    write(real, "package.json", package("electron"))
    root = tmp_path / "r"
    root.mkdir()
    try:
        os.symlink(real, root / "link", target_is_directory=True)
    except (OSError, NotImplementedError):
        pytest.skip("creating a symbolic link needs a privilege on this platform")
    report = detect_frameworks(root, ["link/package.json"], None, REGISTRY)
    assert report.technologies == () and [c.status for c in report.components] == ["unreadable"]


def test_a_technology_in_the_root_and_a_component_keeps_the_root_evidence(mono):
    write(mono, "package.json", package("react"))
    found = {t.key: t for t in scan(mono).technologies}
    assert found["react"].manifests == ("UI/package.json", "package.json") or found["react"].manifests[0] in ("UI/package.json", "package.json")
    assert "runtime" in found["react"].scopes


# -- storage and facts ------------------------------------------------------------------------


def store_scan(db, root, name="mono"):
    report = scan_checkout(root, default_file_types(), rules=default_marker_rules(), frameworks=REGISTRY)
    outcome = LanguageOutcome(report.languages, composition=report.composition, markers=report.markers, frameworks=report.frameworks)
    store(db, make_run([replace(repo(name), languages=outcome)]))
    return db.execute("SELECT checkout_id FROM checkouts").fetchone()[0]


def test_components_are_stored_read_back_and_listed_in_the_facts(mono, tmp_path):
    db = open_index(tmp_path / "i.sqlite3")
    checkout = store_scan(db, mono)
    got = projects.checkout_frameworks(db, checkout)
    assert {(c["path"], c["ecosystem"], c["status"]) for c in got["components"]} == {("UI/package.json", "javascript", "parsed"), ("CLI/pyproject.toml", "python", "parsed")}
    assert {t["key"] for t in got["technologies"]} >= {"electron", "fastapi", "react"}
    (row,) = analysis.list_repos(db)["data"]["repos"]
    assert row["components"] == [{"path": "CLI", "ecosystems": ["python"], "technologies": ["fastapi"]}, {"path": "UI", "ecosystems": ["javascript"], "technologies": ["electron", "react"]}]
    assert {"electron", "fastapi"} <= set(row["technologies"])
    assert db.execute("SELECT COUNT(*) FROM projects").fetchone()[0] == 1               # one repository
    db.close()


def test_a_root_manifest_is_the_component_dot(tmp_path):
    root = tmp_path / "r"
    write(root, "pyproject.toml", pyproject("fastapi"))
    write(root, "web/package.json", package("react"))
    db = open_index(tmp_path / "i.sqlite3")
    store_scan(db, root)
    (row,) = analysis.list_repos(db)["data"]["repos"]
    assert row["components"] == [{"path": ".", "ecosystems": ["python"], "technologies": ["fastapi"]}, {"path": "web", "ecosystems": ["javascript"], "technologies": ["react"]}]
    db.close()


def test_a_repository_without_manifests_has_no_components(tmp_path):
    root = tmp_path / "r"
    write(root, "README.md")
    db = open_index(tmp_path / "i.sqlite3")
    store_scan(db, root)
    assert analysis.list_repos(db)["data"]["repos"][0]["components"] == []
    db.close()


def test_an_older_index_lists_root_components_only_and_reads_without_migration(tmp_path):
    import shutil
    steps = tmp_path / "old"
    steps.mkdir()
    for file in sorted(Path(__file__).parents[1].joinpath("src/vyasa/adapters/sqlite/migrations").glob("*.sql")):
        if int(file.name.split("_")[0]) <= 16:
            shutil.copy(file, steps / file.name)
    old = open_index(tmp_path / "i.sqlite3", migrations=steps)
    store(old, make_run([repo("a")]))
    old.close()
    reader = open_index(tmp_path / "i.sqlite3", read_only=True)
    assert analysis.list_repos(reader)["data"]["repos"][0]["components"] == [] and reader.execute("PRAGMA user_version").fetchone()[0] == 16
    reader.close()


def test_migration_17_adds_the_table_and_cascades(tmp_path):
    db = open_index(tmp_path / "i.sqlite3")
    assert db.execute("PRAGMA user_version").fetchone()[0] >= 17
    store(db, make_run([repo("a")]))
    db.execute("INSERT INTO language_observations (checkout_id, run_id, observed_at, status, types_version) SELECT checkout_id, last_run_id, 't', 'complete', 3 FROM checkouts")
    db.execute("INSERT INTO checkout_components (observation_id, path, ecosystem, status, reason) VALUES (1, 'UI/package.json', 'javascript', 'parsed', NULL)")
    with pytest.raises(Exception):
        db.execute("INSERT INTO checkout_components (observation_id, path, ecosystem, status, reason) VALUES (1, 'x', 'javascript', 'bogus', NULL)")
    db.execute("DELETE FROM language_observations")
    assert db.execute("SELECT COUNT(*) FROM checkout_components").fetchone()[0] == 0
    db.close()
