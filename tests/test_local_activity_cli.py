import io
import json

from test_local_index import make_run, repo, store
from vyasa.adapters.cli.main import main
from vyasa.adapters.sqlite.database import open_index


def call(home, *args):
    out, err = io.StringIO(), io.StringIO()
    code = main(list(args), {"VYASA_HOME": str(home)}, out, err)
    return code, json.loads(out.getvalue())


def test_activity_is_explicit_persisted_and_filterable(tmp_path):
    conn = open_index(tmp_path / "index.sqlite3")
    store(conn, make_run([repo("example")]))
    conn.close()
    code, result = call(tmp_path, "query", "search")
    project = result["data"]["projects"][0]
    assert code == 0 and project["activity"] == "unknown"
    project_id = project["project_id"]
    code, _ = call(tmp_path, "project", "set-activity", "--project", project_id, "--activity", "inactive")
    assert code == 0
    code, result = call(tmp_path, "query", "search", "--activity", "inactive")
    assert code == 0 and [p["project_id"] for p in result["data"]["projects"]] == [project_id]
    code, result = call(tmp_path, "query", "project", project_id)
    assert code == 0 and result["data"]["activity"] == "inactive"


def test_activity_invalid_inputs_do_not_change_existing_designation(tmp_path):
    conn = open_index(tmp_path / "index.sqlite3")
    store(conn, make_run([repo("example")]))
    project_id = conn.execute("SELECT project_id FROM projects").fetchone()[0]
    conn.close()
    assert call(tmp_path, "project", "set-activity", "--project", project_id, "--activity", "active")[0] == 0
    assert call(tmp_path, "project", "set-activity", "--project", project_id, "--activity", "bad")[0] != 0
    assert call(tmp_path, "project", "set-activity", "--project", "missing", "--activity", "inactive")[0] != 0
    assert call(tmp_path, "query", "project", project_id)[1]["data"]["activity"] == "active"


def test_old_index_reads_unknown_and_migrates_on_edit(tmp_path):
    import shutil
    from pathlib import Path
    steps = tmp_path / "migrations"
    steps.mkdir()
    source = Path(__file__).parents[1] / "src/vyasa/adapters/sqlite/migrations"
    for migration in source.glob("*.sql"):
        if int(migration.name[:4]) <= 12:
            shutil.copy(migration, steps / migration.name)
    path = tmp_path / "index.sqlite3"
    conn = open_index(path, migrations=steps)
    store(conn, make_run([repo("example")]))
    conn.close()
    code, result = call(tmp_path, "query", "search", "--activity", "unknown")
    assert code == 0 and result["data"]["projects"][0]["activity"] == "unknown"
    project_id = result["data"]["projects"][0]["project_id"]
    assert call(tmp_path, "project", "set-activity", "--project", project_id, "--activity", "inactive")[0] == 0
    assert call(tmp_path, "query", "project", project_id)[1]["data"]["activity"] == "inactive"
    assert path.with_name("index.sqlite3.bak-v12").exists()


def test_scan_preserves_activity(tmp_path):
    path = tmp_path / "index.sqlite3"
    conn = open_index(path)
    store(conn, make_run([repo("example")]))
    project_id = conn.execute("SELECT project_id FROM projects").fetchone()[0]
    conn.close()
    assert call(tmp_path, "project", "set-activity", "--project", project_id, "--activity", "inactive")[0] == 0
    conn = open_index(path)
    store(conn, make_run([repo("example")]))
    conn.close()
    assert call(tmp_path, "query", "project", project_id)[1]["data"]["activity"] == "inactive"
