"""The query actions, ported from the retired tool tests: same scenarios, driven through the runtime actions."""

import json
from datetime import timedelta

import pytest
from actions_support import call
from test_local_index import ROOT, T0, make_run, repo, store

from vyasa.adapters.sqlite.database import open_index
from vyasa.domain.git_remote import GitRemote


def remote(identity):
    return GitRemote("origin", "github", "github.com", identity)


@pytest.fixture
def index(tmp_path):
    path = tmp_path / "index.sqlite3"
    w = open_index(path)
    store(w, make_run([repo("alpha", remote("github.com/acme/alpha")), repo("beta")]))
    w.close()
    return path


# -- results ---------------------------------------------------------------------------------------------------


def test_search_returns_an_envelope(index):
    result = call(index, "search_projects", {"query": "alp"})
    assert not result.is_error
    body = result.structured_content
    assert body["schema_version"] == "1" and set(body["meta"]) == {"generated_at", "index_version", "freshness"}
    assert [p["display_name"] for p in body["data"]["projects"]] == ["alpha"]
    assert json.loads(result.content[0].text) == body


def test_project_and_status(index):
    pid = call(index, "search_projects", {"query": "alpha"}).structured_content["data"]["projects"][0]["project_id"]
    project = call(index, "get_project", {"project_id": pid}).structured_content
    assert project["data"]["identity"]["aliases"] == ["github.com/acme/alpha"]
    status = call(index, "get_index_status").structured_content
    assert status["data"]["projects"]["total"] == 2


def test_dependencies_action_answers_with_coverage_and_no_root(index):
    pid = call(index, "search_projects", {"query": "alpha"}).structured_content["data"]["projects"][0]["project_id"]
    result = call(index, "get_project_dependencies", {"project_id": pid})
    data = result.structured_content["data"]
    assert data["project_id"] == pid and data["coverage"]["status"] == "not_assessed"
    assert data["dependencies"] == [] and data["dependents"] == [] and str(ROOT) not in json.dumps(result.structured_content)


def test_related_projects_action_answers_from_the_declared_profile(index):
    connection = open_index(index)
    checkout = connection.execute(
        "SELECT c.checkout_id FROM checkouts c JOIN projects p USING (project_id) WHERE p.display_name = 'alpha'"
    ).fetchone()[0]
    fields = {"related_projects": [{"identity": "beta", "relation": "depends_on"}, {"identity": "absent", "relation": "related"}]}
    connection.execute(
        "UPDATE checkout_profiles SET status = 'valid', fields = ?, problems = '[]', read_at = ? WHERE checkout_id = ?",
        (json.dumps(fields), T0.isoformat(), checkout),
    )
    connection.commit()
    connection.close()
    pid = call(index, "search_projects", {"query": "alpha"}).structured_content["data"]["projects"][0]["project_id"]
    data = call(index, "find_related_projects", {"project_id": pid}).structured_content["data"]
    assert [(r["display_name"], r["relationship_type"], r["relationship_status"]) for r in data["relationships"]] == [
        ("beta", "depends_on", "confirmed")
    ]
    assert data["unresolved"] == [{"identity": "absent", "relationship_type": "related_project", "reason": "not_indexed"}]
    assert data["page"] == {"limit": 10, "next_cursor": None, "has_more": False}
    assert str(ROOT) not in json.dumps(data)


def test_tools_leave_the_index_untouched(index):
    before = index.read_bytes()
    pid = call(index, "search_projects").structured_content["data"]["projects"][0]["project_id"]
    call(index, "get_project", {"project_id": pid})
    call(index, "get_project_dependencies", {"project_id": pid})
    call(index, "find_related_projects", {"project_id": pid})
    call(index, "get_index_status")
    assert index.read_bytes() == before


def test_no_result_contains_the_root(index):
    pid = call(index, "search_projects").structured_content["data"]["projects"][0]["project_id"]
    for result in (call(index, "search_projects"), call(index, "get_project", {"project_id": pid}), call(index, "get_index_status")):
        assert str(ROOT) not in json.dumps(result.structured_content)


# -- failures --------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("name,args,code", [
    ("search_projects", {"state": "retired"}, "INVALID_INPUT"),
    ("search_projects", {"limit": 0}, "INVALID_INPUT"),
    ("search_projects", {"cursor": "junk"}, "INVALID_CURSOR"),
    ("get_project", {"project_id": "nope"}, "PROJECT_NOT_FOUND"),
    ("get_project_dependencies", {"project_id": "nope"}, "PROJECT_NOT_FOUND"),
    ("get_project_dependencies", {"project_id": ""}, "INVALID_INPUT"),
    ("find_related_projects", {"project_id": "nope"}, "PROJECT_NOT_FOUND"),
    ("find_related_projects", {"project_id": ""}, "INVALID_INPUT"),
    ("find_related_projects", {"project_id": "x", "relationship_types": ["sibling"]}, "INVALID_INPUT"),
])
def test_domain_failures_are_structured(index, name, args, code):
    result = call(index, name, args)
    assert result.is_error and result.structured_content["error"]["code"] == code
    assert result.structured_content["error"]["message"]


def test_missing_index_is_reported_and_not_created(tmp_path):
    missing = tmp_path / "none" / "index.sqlite3"
    result = call(missing, "get_index_status")
    assert result.is_error and result.structured_content["error"]["code"] == "INDEX_UNAVAILABLE"
    assert str(tmp_path) not in json.dumps(result.structured_content)
    assert not missing.parent.exists()


def test_unexpected_errors_are_generic(index, monkeypatch, capsys):
    from vyasa.application import query

    def boom(*a, **k):
        raise RuntimeError("secret detail /home/x")

    monkeypatch.setattr(query, "get_index_status", boom)
    result = call(index, "get_index_status")
    assert result.structured_content["error"]["code"] == "RUNTIME_EXECUTION_FAILED"
    assert "secret" not in json.dumps(result.structured_content)


# -- stdio ------------------------------------------------------------------------------------------------------


# -- the SDK is optional ----------------------------------------------------------------------------------------


def run_blocked(code):
    blocker = "import sys; sys.modules['mcp'] = None; "
    env = {**os.environ, "PYTHONPATH": str(SRC)}
    return subprocess.run([sys.executable, "-c", blocker + code], capture_output=True, text=True, env=env, timeout=60)


# -- the profile guide ---------------------------------------------------------------------------------------


def test_guide_needs_no_index_and_creates_nothing(tmp_path):
    missing = tmp_path / "none" / "index.sqlite3"
    result = call(missing, "get_profile_guide")
    assert not result.is_error and result.structured_content["schema_version"] == "1"
    assert set(result.structured_content["meta"]) == {"generated_at"}
    assert not missing.parent.exists()


def test_guide_action_returns_the_domain_guide(index):
    from vyasa.domain.profile import profile_guide

    result = call(index, "get_profile_guide")
    assert result.structured_content["data"] == profile_guide()


# -- languages ---------------------------------------------------------------------------------------------------


@pytest.fixture
def lang_index(tmp_path):
    from dataclasses import replace

    from vyasa.domain.file_composition import Evidence, WalkLimits
    from vyasa.domain.languages import LanguageOutcome, LanguageReport

    path = tmp_path / "index.sqlite3"
    w = open_index(path)
    found = LanguageOutcome(LanguageReport((("Python", 2),), (), None, Evidence(2, (), WalkLimits())))
    store(w, make_run([replace(repo("alpha"), languages=found), repo("beta")]))
    w.close()
    return path


def test_search_filters_by_language_through_the_tool(lang_index):
    body = call(lang_index, "search_projects", {"language": ["python"], "language_status": "files_detected"}).structured_content
    assert [p["display_name"] for p in body["data"]["projects"]] == ["alpha"]
    assert body["data"]["projects"][0]["language_matches"] == [{"label": "Python", "statuses": ["files_detected"]}]


def test_unknown_language_is_a_structured_error(lang_index):
    result = call(lang_index, "search_projects", {"language": "Pyhton"})
    assert result.is_error and result.structured_content["error"]["code"] == "INVALID_INPUT"
    assert "Python" in result.structured_content["error"]["message"]


def test_details_carry_languages_per_checkout(lang_index):
    pid = call(lang_index, "search_projects", {"query": "alpha"}).structured_content["data"]["projects"][0]["project_id"]
    (checkout,) = call(lang_index, "get_project", {"project_id": pid}).structured_content["data"]["checkouts"]
    assert checkout["languages"]["items"] == [{"label": "Python", "status": "files_detected", "files": 2}]


# -- composition -------------------------------------------------------------------------------------------------


@pytest.fixture
def comp_index(tmp_path):
    from dataclasses import replace

    from vyasa.domain.file_composition import Evidence, FileComposition, WalkLimits
    from vyasa.domain.languages import LanguageOutcome, LanguageReport

    path = tmp_path / "index.sqlite3"
    w = open_index(path)
    evidence = Evidence(2, (), WalkLimits())
    docs = LanguageOutcome(LanguageReport((), (), None, evidence), composition=FileComposition(0, 4, 0, None, evidence))
    code = LanguageOutcome(LanguageReport((("Python", 3),), (), None, evidence), composition=FileComposition(3, 1, 0, None, evidence))
    store(w, make_run([replace(repo("notes"), languages=docs), replace(repo("app"), languages=code)]))
    w.close()
    return path


def test_search_filters_documentation_only_through_the_tool(comp_index):
    for value, expected in ((True, ["notes"]), (False, ["app"])):
        body = call(comp_index, "search_projects", {"documentation_only": value}).structured_content
        assert [p["display_name"] for p in body["data"]["projects"]] == expected


def test_non_boolean_documentation_only_is_rejected_by_the_action_schema(comp_index):
    result = call(comp_index, "search_projects", {"documentation_only": "maybe"})
    assert result.is_error


def test_details_carry_composition_per_checkout(comp_index):
    pid = call(comp_index, "search_projects", {"query": "notes"}).structured_content["data"]["projects"][0]["project_id"]
    (checkout,) = call(comp_index, "get_project", {"project_id": pid}).structured_content["data"]["checkouts"]
    assert checkout["composition"]["total"] == 4 and checkout["composition"]["documentation_only"] is True


# -- markers -----------------------------------------------------------------------------------------------------


@pytest.fixture
def marker_index(tmp_path):
    from dataclasses import replace

    from vyasa.domain.file_composition import Evidence, WalkLimits
    from vyasa.domain.languages import LanguageOutcome, LanguageReport
    from vyasa.domain.markers import MarkerFound, MarkerReport

    path = tmp_path / "index.sqlite3"
    w = open_index(path)
    languages = LanguageReport((), (), None, Evidence(2, (), WalkLimits()))
    tested = LanguageOutcome(languages, markers=MarkerReport((MarkerFound("tests", 1, ("test_directory",), (("tests", None),)),), 1, None))
    bare = LanguageOutcome(languages, markers=MarkerReport((), 1, None))
    store(w, make_run([replace(repo("tested"), languages=tested), replace(repo("bare"), languages=bare)]))
    w.close()
    return path


def test_search_filters_by_marker_through_the_tool(marker_index):
    for args, expected in (
        ({"marker": ["tests"]}, ["tested"]),
        ({"marker": "tests", "marker_state": "detected"}, ["tested"]),
        ({"marker": "tests", "marker_state": "not_detected"}, ["bare"]),
    ):
        body = call(marker_index, "search_projects", args).structured_content
        assert [p["display_name"] for p in body["data"]["projects"]] == expected


def test_unknown_marker_is_a_structured_error(marker_index):
    result = call(marker_index, "search_projects", {"marker": "readmee"})
    assert result.is_error and result.structured_content["error"]["code"] == "INVALID_INPUT"
    assert "readme" in result.structured_content["error"]["message"]


def test_details_carry_markers_per_checkout(marker_index):
    pid = call(marker_index, "search_projects", {"query": "tested"}).structured_content["data"]["projects"][0]["project_id"]
    (checkout,) = call(marker_index, "get_project", {"project_id": pid}).structured_content["data"]["checkouts"]
    states = {i["marker"]: i["state"] for i in checkout["markers"]["items"]}
    assert states["tests"] == "detected" and states["readme"] == "not_detected"


# -- frameworks --------------------------------------------------------------------------------------------------


@pytest.fixture
def framework_index(tmp_path):
    from dataclasses import replace

    from vyasa.application.scanning.frameworks import default_registry, technologies_of
    from vyasa.domain.file_composition import Evidence, WalkLimits
    from vyasa.domain.frameworks import Dependency, FrameworkReport, ManifestResult
    from vyasa.domain.languages import LanguageOutcome, LanguageReport

    registry = default_registry()
    manifests = (ManifestResult("pyproject.toml", "python", "parsed", None, (Dependency("fastapi", ">=0.1", "runtime"),), 1, 0, False),)
    report = FrameworkReport(manifests, (), technologies_of(manifests, registry), registry.version, None)
    languages = LanguageReport((), (), None, Evidence(2, (), WalkLimits()))
    path = tmp_path / "index.sqlite3"
    w = open_index(path)
    store(w, make_run([replace(repo("api"), languages=LanguageOutcome(languages, frameworks=report)), repo("plain")]))
    w.close()
    return path


def test_search_filters_by_technology_through_the_tool(framework_index):
    body = call(framework_index, "search_projects", {"technology": ["FastAPI"]}).structured_content
    assert [p["display_name"] for p in body["data"]["projects"]] == ["api"]


def test_unknown_technology_is_a_structured_error(framework_index):
    result = call(framework_index, "search_projects", {"technology": "fastapii"})
    assert result.is_error and result.structured_content["error"]["code"] == "INVALID_INPUT"
    assert "fastapi" in result.structured_content["error"]["message"]


def test_details_carry_frameworks_per_checkout(framework_index):
    pid = call(framework_index, "search_projects", {"query": "api"}).structured_content["data"]["projects"][0]["project_id"]
    (checkout,) = call(framework_index, "get_project", {"project_id": pid}).structured_content["data"]["checkouts"]
    frameworks = checkout["frameworks"]
    assert [t["key"] for t in frameworks["technologies"]] == ["fastapi"] and frameworks["technologies"][0]["name"] == "FastAPI"
    assert {e["ecosystem"]: e["state"] for e in frameworks["ecosystems"]}["python"] == "detected"


# -- profile context ---------------------------------------------------------------------------------------------


def test_profile_context_action_serves_the_stored_bundle(index):
    pid = call(index, "search_projects", {"query": "alpha"}).structured_content["data"]["projects"][0]["project_id"]
    result = call(index, "get_profile_context", {"project_id": pid})
    assert not result.is_error
    data = result.structured_content["data"]
    assert data["source"]["kind"] == "index" and data["project_id"] == pid and data["display_name"] == "alpha"
    assert data["checkouts"][0]["differences"] == [] and data["profile"]["status"] == "absent" and data["workflow"]
    assert "path" not in data["checkouts"][0] and str(index.parent) not in json.dumps(result.structured_content)


@pytest.mark.parametrize("arguments,code", [({"project_id": "nope"}, "PROJECT_NOT_FOUND"), ({"project_id": ""}, "INVALID_INPUT")])
def test_profile_context_action_failures_are_structured(index, arguments, code):
    result = call(index, "get_profile_context", arguments)
    assert result.is_error and result.structured_content["error"]["code"] == code


