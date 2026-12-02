import json
from pathlib import Path

import pytest

from vyasa.adapters.sqlite import projects
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import query
from vyasa.application.indexing.store import store_run
from vyasa.application.scanning.discovery import discover_repositories
from vyasa.domain.index import IndexStoreError


def make_repo(path: Path, remote: str | None = None) -> Path:
    (path / ".git").mkdir(parents=True)
    (path / ".git" / "HEAD").write_text("ref: refs/heads/main\n")
    cfg = "[core]\n\tbare = false\n" + (f'[remote "origin"]\n\turl = {remote}\n' if remote else "")
    (path / ".git" / "config").write_text(cfg)
    return path


def write_profile(repo: Path, text: str) -> Path:
    folder = repo / ".vyasa"
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "project-profile.toml"
    path.write_text(text, encoding="utf-8")
    return path


def v1(*relations: tuple[str, str]) -> str:
    lines = ["schema_version = 1", "related_projects = ["]
    lines += [f'  {{ identity = "{identity}", relation = "{relation}" }},' for identity, relation in relations]
    return "\n".join(lines + ["]"]) + "\n"


def v2(*labels: str) -> str:
    listing = ", ".join(f'"{label}"' for label in labels)
    return f'schema_version = 2\n\n[project.relationships]\nrelated_project_ids = [{listing}]\n'


def scan(index, root):
    return store_run(index, discover_repositories(root), owner="t")


@pytest.fixture
def workspace(tmp_path):
    root = tmp_path / "ws"
    root.mkdir()
    return root


@pytest.fixture
def index(tmp_path):
    connection = open_index(tmp_path / "i.sqlite3")
    yield connection
    connection.close()


def project_id(index, name):
    return next(r["project_id"] for r in projects.list_projects(index) if r["display_name"] == name)


def three_projects(workspace):
    make_repo(workspace / "alpha", "https://github.com/acme/alpha.git")
    make_repo(workspace / "ledger", "https://github.com/acme/ledger.git")
    make_repo(workspace / "notes")


def relationships(index, name, **kwargs):
    return query.find_related_projects(index, project_id(index, name), **kwargs)["data"]


# -- declared relationships -------------------------------------------------------------------------------------


def test_a_declared_dependency_resolves_through_the_remote_alias(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("github.com/acme/ledger", "depends_on")))
    scan(index, workspace)
    data = relationships(index, "alpha")
    (found,) = data["relationships"]
    assert found["project_id"] == project_id(index, "ledger")
    assert found["display_name"] == "ledger"
    assert found["relationship_type"] == "depends_on"
    assert found["relationship_status"] == "confirmed"
    assert found["rule_id"] == "declared_in_profile"
    assert found["evidence_refs"] == ["profile.related_projects"]
    assert found["observed_at"]
    assert data["unresolved"] == []


def test_a_schema_two_label_resolves_by_display_name(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v2("Ledger"))
    scan(index, workspace)
    (found,) = relationships(index, "alpha")["relationships"]
    assert found["display_name"] == "ledger"
    assert found["relationship_type"] == "related_project"
    assert found["evidence_refs"] == ["profile.project.relationships.related_project_ids"]


def test_related_and_used_by_are_returned_as_declared(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("github.com/acme/ledger", "related"), ("notes", "used_by")))
    scan(index, workspace)
    found = {r["display_name"]: r["relationship_type"] for r in relationships(index, "alpha")["relationships"]}
    assert found == {"ledger": "related_project", "notes": "used_by"}


def test_two_relationships_to_one_project_are_kept_apart(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("github.com/acme/ledger", "depends_on"), ("ledger", "related")))
    scan(index, workspace)
    found = [(r["display_name"], r["relationship_type"]) for r in relationships(index, "alpha")["relationships"]]
    assert sorted(found) == [("ledger", "depends_on"), ("ledger", "related_project")]


def test_an_unresolved_declaration_is_reported_not_invented(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("github.com/acme/absent", "depends_on"), ("github.com/acme/ledger", "depends_on")))
    scan(index, workspace)
    data = relationships(index, "alpha")
    assert [r["display_name"] for r in data["relationships"]] == ["ledger"]
    assert data["unresolved"] == [{"identity": "github.com/acme/absent", "relationship_type": "depends_on", "reason": "not_indexed"}]


def test_an_ambiguous_display_name_is_reported(tmp_path):
    root_a = tmp_path / "a"
    root_b = tmp_path / "b"
    for root in (root_a, root_b):
        root.mkdir()
        make_repo(root / "dup")
    make_repo(root_a / "alpha")
    write_profile(root_a / "alpha", v2("dup"))
    connection = open_index(tmp_path / "i.sqlite3")
    scan(connection, root_a)
    scan(connection, root_b)
    try:
        (declared,) = query.find_related_projects(connection, project_id(connection, "alpha"))["data"]["unresolved"]
        assert declared == {"identity": "dup", "relationship_type": "related_project", "reason": "ambiguous"}
    finally:
        connection.close()


def test_a_project_cannot_be_related_to_itself(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("github.com/acme/alpha", "related")))
    scan(index, workspace)
    data = relationships(index, "alpha")
    assert data["relationships"] == [] and data["unresolved"] == []


def test_no_profile_is_an_empty_success(workspace, index):
    three_projects(workspace)
    scan(index, workspace)
    data = relationships(index, "alpha")
    assert data["relationships"] == [] and data["unresolved"] == []
    assert data["page"] == {"limit": 10, "next_cursor": None, "has_more": False}


# -- filters and paging -----------------------------------------------------------------------------------------


def test_relationship_types_filters(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("github.com/acme/ledger", "depends_on"), ("notes", "related"), ("notes", "used_by")))
    scan(index, workspace)
    assert [r["relationship_type"] for r in relationships(index, "alpha", relationship_types=["depends_on"])["relationships"]] == ["depends_on"]
    assert [r["relationship_type"] for r in relationships(index, "alpha", relationship_types="used_by")["relationships"]] == ["used_by"]


def test_pages_split_on_identity_and_type_without_loss(workspace, index):
    three_projects(workspace)
    write_profile(
        workspace / "alpha",
        v1(
            ("github.com/acme/ledger", "depends_on"),
            ("github.com/acme/ledger", "related"),
            ("notes", "related"),
            ("ledger", "used_by"),
        ),
    )
    scan(index, workspace)
    first = relationships(index, "alpha", limit=2)
    second = relationships(index, "alpha", limit=2, cursor=first["page"]["next_cursor"])
    seen = [(r["display_name"], r["relationship_type"]) for r in first["relationships"] + second["relationships"]]
    assert sorted(seen) == [
        ("ledger", "depends_on"),
        ("ledger", "related_project"),
        ("ledger", "used_by"),
        ("notes", "related_project"),
    ]
    assert first["page"]["has_more"] is True and second["page"]["has_more"] is False
    assert second["page"]["next_cursor"] is None


def test_ordering_is_by_name_then_identifier_then_type(workspace, index):
    three_projects(workspace)
    write_profile(workspace / "alpha", v1(("notes", "related"), ("github.com/acme/ledger", "depends_on")))
    scan(index, workspace)
    assert [r["display_name"] for r in relationships(index, "alpha")["relationships"]] == ["ledger", "notes"]


# -- failures ---------------------------------------------------------------------------------------------------


def test_unknown_project_is_reported(workspace, index):
    scan(index, workspace)
    with pytest.raises(IndexStoreError) as error:
        query.find_related_projects(index, "nope")
    assert error.value.code == "PROJECT_NOT_FOUND"


@pytest.mark.parametrize("kwargs", [
    {"relationship_types": ["sibling"]},
    {"relationship_types": [1]},
    {"limit": 0},
    {"limit": 101},
    {"limit": True},
    {"cursor": "junk"},
])
def test_invalid_input_is_rejected(workspace, index, kwargs):
    three_projects(workspace)
    scan(index, workspace)
    with pytest.raises(IndexStoreError):
        query.find_related_projects(index, project_id(index, "alpha"), **kwargs)
