import io
import json
import subprocess

from vyasa.adapters.cli.main import main


def call(home, *args):
    out, err = io.StringIO(), io.StringIO()
    code = main(args, {"VYASA_HOME": str(home)}, out, err)
    return code, out.getvalue(), err.getvalue()


def setup(tmp_path):
    home = tmp_path / "data"
    home.mkdir()
    roots = [tmp_path / "one", tmp_path / "two"]
    for root, name in zip(roots, ("alpha", "beta")):
        project = root / name
        project.mkdir(parents=True)
        subprocess.run(["git", "init", "-q", str(project)], check=True)
        (project / "package.json").write_text('{"name":"' + name + '"}', encoding="utf-8")
    (home / "config.toml").write_text("[workspace]\nroots = " + json.dumps([str(r) for r in roots]), encoding="utf-8")
    return home, roots


def test_list_roots_does_not_create_index(tmp_path):
    home, roots = setup(tmp_path)
    code, out, _ = call(home, "query", "workspaces")
    assert code == 0
    assert [x["root"] for x in json.loads(out)["data"]["workspaces"]] == [str(x) for x in roots]
    assert not (home / "index.sqlite3").exists()


def test_selected_root_search_and_scan_are_isolated(tmp_path):
    home, roots = setup(tmp_path)
    assert call(home, "scan")[0] == 0
    for root, name in zip(roots, ("alpha", "beta")):
        code, out, _ = call(home, "query", "search", "--workspace", str(root), "--limit", "1")
        assert code == 0
        assert [x["display_name"] for x in json.loads(out)["data"]["projects"]] == [name]
    (roots[1] / "beta").rename(roots[1] / "moved")
    assert call(home, "scan", "--workspace", str(roots[0]))[0] == 0
    code, out, _ = call(home, "query", "search", "--workspace", str(roots[1]))
    assert code == 0
    assert json.loads(out)["data"]["projects"][0]["state"] == "active"


def test_unconfigured_root_rejected_without_creating_index(tmp_path):
    home, _ = setup(tmp_path)
    code, _, _ = call(home, "scan", "--workspace", str(tmp_path / "other"))
    assert code != 0
    assert not (home / "index.sqlite3").exists()
    code, out, _ = call(home, "query", "search", "--workspace", str(tmp_path / "other"))
    assert code != 0 and json.loads(out)["error"]


def test_workspace_filter_applies_before_pagination(tmp_path):
    home, roots = setup(tmp_path)
    project = roots[0] / "zeta"
    project.mkdir()
    subprocess.run(["git", "init", "-q", str(project)], check=True)
    (project / "package.json").write_text('{"name":"zeta"}', encoding="utf-8")
    assert call(home, "scan")[0] == 0
    code, out, _ = call(home, "query", "search", "--workspace", str(roots[0]), "--limit", "1")
    first = json.loads(out)["data"]
    assert code == 0 and first["page"]["next_cursor"]
    code, out, _ = call(home, "query", "search", "--workspace", str(roots[0]), "--limit", "1", "--cursor", first["page"]["next_cursor"])
    second = json.loads(out)["data"]
    assert code == 0
    assert {first["projects"][0]["display_name"], second["projects"][0]["display_name"]} == {"alpha", "zeta"}
    assert not second["page"]["has_more"]


def test_register_workspace_preserves_settings_and_rejects_overlap(tmp_path):
    home, roots = setup(tmp_path)
    config = home / "config.toml"
    config.write_text(config.read_text(encoding="utf-8") + "\n[report]\nmax_file_kib = 300\n", encoding="utf-8")
    new_root = tmp_path / "three"
    new_root.mkdir()
    code, out, _ = call(home, "workspace", "add", "--root", str(new_root))
    assert code == 0, out
    code, out, _ = call(home, "query", "workspaces")
    assert {x["root"] for x in json.loads(out)["data"]["workspaces"]} == {str(x) for x in [*roots, new_root]}
    import tomllib
    assert tomllib.loads(config.read_text(encoding="utf-8"))["report"]["max_file_kib"] == 300
    before = config.read_bytes()
    code, out, _ = call(home, "workspace", "add", "--root", str(roots[0]))
    assert code != 0 and json.loads(out)["error"]
    assert config.read_bytes() == before


def test_workspace_sort_is_stable_across_pages(tmp_path):
    home, roots = setup(tmp_path)
    assert call(home, "scan")[0] == 0
    code, out, _ = call(home, "query", "search", "--sort", "workspace", "--limit", "1")
    assert code == 0
    first = json.loads(out)["data"]
    assert first["projects"][0]["display_name"] == "alpha"
    cursor = first["page"]["next_cursor"]
    assert cursor
    code, out, _ = call(home, "query", "search", "--sort", "workspace", "--limit", "1", "--cursor", cursor)
    assert code == 0 and json.loads(out)["data"]["projects"][0]["display_name"] == "beta"
    code, _, _ = call(home, "query", "search", "--sort", "technology", "--cursor", cursor)
    assert code != 0


def test_technology_and_combined_sort_across_pages(tmp_path):
    home, roots = setup(tmp_path)
    (roots[0] / "alpha" / "package.json").write_text('{"dependencies":{"react":"1"}}', encoding="utf-8")
    (roots[1] / "beta" / "package.json").write_text('{"dependencies":{"express":"1"}}', encoding="utf-8")
    assert call(home, "scan")[0] == 0
    for sort, expected in (("technology", ["beta", "alpha"]), ("workspace-technology", ["alpha", "beta"])):
        cursor = None
        found = []
        while True:
            args = ["query", "search", "--sort", sort, "--limit", "1"]
            if cursor:
                args += ["--cursor", cursor]
            code, out, _ = call(home, *args)
            assert code == 0
            data = json.loads(out)["data"]
            found.extend(p["display_name"] for p in data["projects"])
            cursor = data["page"]["next_cursor"]
            if not cursor:
                break
        assert found == expected
