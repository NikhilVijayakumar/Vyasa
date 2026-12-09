"""Backend operations that need no index or only read it. Shared by the command line and the runtime actions.

Each function returns the shared envelope and raises ``IndexStoreError`` with a stable code on failure.
"""

from __future__ import annotations

import os
from contextlib import contextmanager
from collections.abc import Callable, Mapping
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from vyasa import __version__
from vyasa.adapters.sqlite import reports
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import profile_context
from vyasa.application import analysis
from vyasa.application import query as queries
from vyasa.application import rules, skills, usage, workforce, workforce_briefs, workforce_bundle, workforce_chakra_sync, workforce_employees, workforce_planning, workforce_portfolio, workforce_sprints
from vyasa.application.configuration.workspace import check_roots, data_directory, load_workspace_config
from vyasa.application.configuration.workspace_add import add_workspace, remove_workspace
from vyasa.application.configuration.workspace_names import read_name, write_name
from vyasa.application.configuration import workspace_profile, workspace_settings
from vyasa.application.indexing.store import index_path
from vyasa.application.scanning.frameworks import default_registry
from vyasa.domain.index import INTERNAL_ERROR, INVALID_INPUT, UNAVAILABLE, IndexStoreError
from vyasa.domain.profile import profile_guide as _profile_guide
from vyasa.domain.report import report_template as _report_template
from vyasa.domain.workspace_config import NotConfigured

CAPABILITIES = {"project_scan": 1, "project_activity": 1, "workspace_add": 1, "workspace_remove": 1, "workspace_rules": 1, "workspace_profile": 1, "workspace_skills": 1, "inventory_sort": 1, "agent_usage": 1, "repo_analysis": 1, "workspace_settings": 1, "workforce_definitions": 1, "workforce_employees": 1, "workforce_planning": 1, "workforce_briefs": 1, "workforce_portfolio": 1, "workforce_chakra_parity": 1, "workforce_chakra_bundle": 1, "workforce_chakra_sync": 1}
NO_INDEX = "The index is not available. Run a scan first."


def _envelope(data: dict) -> dict:
    return {"schema_version": "1", "data": data}


def _generated() -> dict:
    return {"generated_at": datetime.now(timezone.utc).isoformat()}


def selected_root(config, requested: str) -> Path:
    key = os.path.normcase(os.path.normpath(requested))
    root = next((r for r in config.roots if os.path.normcase(os.path.normpath(str(r))) == key), None)
    if root is None:
        raise IndexStoreError(INVALID_INPUT, "The workspace is not a configured root.")
    return root


def backend_version() -> dict:
    return _envelope({"version": __version__})


def capabilities() -> dict:
    return _envelope({"capabilities": dict(CAPABILITIES)})


def technologies() -> dict:
    try:
        registry = default_registry()
        entries = [{"key": e.key, "name": e.name, "category": e.category, "ecosystem": e.ecosystem, "stack": e.stack,
                    "detected_by": [*(["dependency"] if e.dependencies else []), *(["file"] if e.files else [])]}
                   for e in sorted(registry.entries, key=lambda e: (e.name.casefold(), e.key))]
    except Exception:  # noqa: BLE001 - avoid exposing internal paths
        raise IndexStoreError(INTERNAL_ERROR, "The technology catalog is unavailable.") from None
    return _envelope({"registry_version": registry.version, "technologies": entries})


def workspaces(environ: Mapping[str, str]) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    days = _activity_days(environ)
    profiles = _profiles(environ)
    return _envelope({"workspaces": [
        {"root": str(item.root), "status": item.status, "name": read_name(data_directory(environ), item.root),
         "activity_days": days.get(str(item.root), workspace_settings.DEFAULT_ACTIVITY_DAYS),
         **profiles.get(str(item.root), workspace_profile.EMPTY)}
        for item in check_roots(config)]})


def _profiles(environ: Mapping[str, str]) -> dict[str, dict]:
    """The stored workspace profiles; listing works without an index and never migrates one."""
    path = index_path(environ)
    if not path.is_file():
        return {}
    try:
        connection = open_index(path, read_only=True)
        try:
            return workspace_profile.read_all(connection)
        finally:
            connection.close()
    except (IndexStoreError, OSError):
        return {}


def workspace_set_profile(environ: Mapping[str, str], root: object, focus: object, look_for: object, agents: object) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    if not isinstance(root, str) or not root:
        raise IndexStoreError(INVALID_INPUT, "root must be a configured workspace root")
    configured = selected_root(config, root)
    profile = workspace_profile.validate(focus, look_for, agents)
    connection = open_index(index_path(environ))  # a profile may be written before the first scan
    try:
        workspace_profile.write(connection, str(configured), profile)
    finally:
        connection.close()
    return _envelope({"root": str(configured), **profile})


def _activity_days(environ: Mapping[str, str]) -> dict[str, int]:
    """The stored activity windows. Listing workspaces works without an index, and never migrates one."""
    path = index_path(environ)
    if not path.is_file():
        return {}
    try:
        connection = open_index(path, read_only=True)
        try:
            return workspace_settings.read_all(connection)
        finally:
            connection.close()
    except (IndexStoreError, OSError):
        return {}


def workspace_set_activity_days(environ: Mapping[str, str], root: str, days: object) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    configured = selected_root(config, root)
    workspace_settings.validate_days(days)
    connection = open_index(index_path(environ))  # a setting may be made before the first scan: the index is created and migrated
    try:
        value = workspace_settings.write_days(connection, str(configured), days)
    finally:
        connection.close()
    return _envelope({"root": str(configured), "activity_days": value})


def read(environ: Mapping[str, str], function: Callable[..., Any], *args: object, **kwargs: object) -> Any:
    """Open the index read-only for one question. Never creates or updates it."""
    path = index_path(environ)
    if not path.is_file():
        raise IndexStoreError(UNAVAILABLE, NO_INDEX)
    connection = open_index(path, read_only=True)
    try:
        return function(connection, *args, **kwargs)
    finally:
        connection.close()


def index_status(environ: Mapping[str, str]) -> dict:
    return read(environ, queries.get_index_status)


def search_projects(environ: Mapping[str, str], *, workspace: str | None = None, **filters: object) -> dict:
    resolved = None
    if workspace is not None:
        config = load_workspace_config(None, environ)
        if isinstance(config, NotConfigured):
            raise IndexStoreError(UNAVAILABLE, config.reason)
        resolved = str(selected_root(config, workspace))
    return read(environ, queries.search_projects, workspace=resolved, **filters)


def get_project(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, queries.get_project, project_id)


def project_checkouts(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, queries.get_project_checkouts, project_id)


def project_dependencies(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, queries.get_project_dependencies, project_id)


def project_context(environ: Mapping[str, str], project_id: str) -> dict:
    return read(environ, profile_context.profile_context, project_id)


def project_report(environ: Mapping[str, str], project_id: str, section: str | None = None) -> dict:
    return read(environ, queries.get_project_report, project_id, section)


def related_projects(environ: Mapping[str, str], project_id: str, **options: object) -> dict:
    return read(environ, queries.find_related_projects, project_id, **options)


def profile_guide() -> dict:
    return {"schema_version": queries.SCHEMA_VERSION, "data": _profile_guide(), "meta": _generated()}


def report_template(environ: Mapping[str, str]) -> dict:
    """The template with the limits the latest scan applied, or the defaults when there is no usable index."""
    limits, source = None, "default"
    try:
        found = read(environ, reports.latest_limits)
    except Exception:  # noqa: BLE001 - the template must work without a usable index
        found = None
    if found is not None:
        limits, source = found, "index"
    return {"schema_version": queries.SCHEMA_VERSION, "data": _report_template(limits, source), "meta": _generated()}


def workspace_add(environ: Mapping[str, str], root: str) -> dict:
    return _envelope({"root": add_workspace(environ, root)})


def workspace_remove(environ: Mapping[str, str], root: str) -> dict:
    return _envelope({"root": remove_workspace(environ, root)})


def workspace_set_name(environ: Mapping[str, str], root: str, name: str) -> dict:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    configured = selected_root(config, root)
    return _envelope({"root": str(configured), "name": write_name(data_directory(environ), configured, name)})


def set_activity(environ: Mapping[str, str], project_id: str, activity: str) -> dict:
    path = index_path(environ)
    if activity not in ("active", "inactive", "auto") or not project_id or not path.is_file():
        raise IndexStoreError(INVALID_INPUT, "Invalid activity request or unavailable index.")
    connection = open_index(path)
    try:
        changed = connection.execute("UPDATE projects SET activity = ? WHERE project_id = ?", (None if activity == "auto" else activity, project_id)).rowcount
    finally:
        connection.close()
    if not changed:
        raise IndexStoreError(INVALID_INPUT, "Project not found.")
    return _envelope({"project_id": project_id, "activity": activity})


def usage_refresh(environ: Mapping[str, str]) -> dict:
    path = index_path(environ)
    if not path.is_file():
        raise IndexStoreError(UNAVAILABLE, NO_INDEX)
    connection = open_index(path)
    try:
        return usage.refresh(connection, environ)
    finally:
        connection.close()


def usage_summary(environ: Mapping[str, str]) -> dict:
    return read(environ, usage.summary)


def usage_query(environ: Mapping[str, str], *, workspace: str | None = None, **filters: object) -> dict:
    if workspace is not None:
        config = load_workspace_config(None, environ)
        if isinstance(config, NotConfigured):
            raise IndexStoreError(UNAVAILABLE, config.reason)
        workspace = str(selected_root(config, workspace))
    return read(environ, usage.query, workspace=workspace, **filters)


def analysis_repos(environ: Mapping[str, str], *, workspace: str | None = None, **options: object) -> dict:
    resolved = None
    if workspace is not None:
        config = load_workspace_config(None, environ)
        if isinstance(config, NotConfigured):
            raise IndexStoreError(UNAVAILABLE, config.reason)
        resolved = str(selected_root(config, workspace))
    return read(environ, analysis.list_repos, workspace=resolved, **options)


# -- workspace rules ---------------------------------------------------------------------------------------------

@contextmanager
def _rule_writer(environ: Mapping[str, str]):
    connection = open_index(index_path(environ))  # created and migrated: rules may be approved before the first scan
    try:
        yield connection
    finally:
        connection.close()


@contextmanager
def _rule_reader(environ: Mapping[str, str]):
    path = index_path(environ)
    connection = open_index(path, read_only=True) if path.is_file() else None
    try:
        yield connection
    finally:
        if connection is not None:
            connection.close()


def _rule_root(environ: Mapping[str, str], root: object) -> str:
    config = load_workspace_config(None, environ)
    if isinstance(config, NotConfigured):
        raise IndexStoreError(UNAVAILABLE, config.reason)
    if not isinstance(root, str) or not root:
        raise IndexStoreError(INVALID_INPUT, "root must be a configured workspace root")
    return str(selected_root(config, root))


def _workspace_repos(connection, root: str) -> list[dict]:
    """The repositories of one workspace from the facts rows (an index without them gives none)."""
    if connection is None:
        return []
    repos, cursor = [], None
    while True:
        page = analysis.list_repos(connection, workspace=root, limit=analysis.MAX_LIMIT, cursor=cursor)["data"]
        repos += page["repos"]
        cursor = page["page"]["next_cursor"]
        if not cursor:
            return repos


def rule_list(environ: Mapping[str, str], root: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"rules": rules.read_rules(environ, root, connection)})


def rule_get(environ: Mapping[str, str], root: object, rule_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(rules.get_rule(environ, root, connection, rule_id))


def rule_save(environ: Mapping[str, str], root: object, rule: object) -> dict:
    root = _rule_root(environ, root)
    saved = rules.save_rule(environ, root, rule)
    with _rule_reader(environ) as connection:
        found = next(r for r in rules.read_rules(environ, root, connection) if r["id"] == saved["id"])   # an invalid rule (a missing skill) is still saved
    return _envelope({"id": found["id"], "hash": found.get("hash"), "status": found["status"], **({"message": found["message"]} if "message" in found else {})})


def rule_delete(environ: Mapping[str, str], root: object, rule_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(rules.delete_rule(environ, root, connection, rule_id))


def rule_approve(environ: Mapping[str, str], root: object, rule_id: object, digest: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(rules.approve(connection, environ, root, rule_id, digest))


def rule_author_start(environ: Mapping[str, str], root: object, description: object, agent: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(rules.author_start(connection, root, description, agent))


def rule_run_plan(environ: Mapping[str, str], root: object, rule_ids: object, project_ids: object, agent: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(rules.plan(connection, environ, root, rule_ids, project_ids, agent, _workspace_repos(connection, root)))


def rule_run_start(environ: Mapping[str, str], plan_id: object) -> dict:
    with _rule_writer(environ) as connection:
        return _envelope(rules.start(connection, environ, plan_id))


def rule_run_next(environ: Mapping[str, str], root: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope({"run": rules.next_run(connection, root)})


def rule_run_cancel(environ: Mapping[str, str], root: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(rules.cancel(connection, root))


def rule_run_list(environ: Mapping[str, str], root: object, limit: object = 100) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(rules.list_runs(connection, root, limit) if rules.ready(connection) else {"runs": []})


def rule_task(environ: Mapping[str, str], run_id: object) -> str:
    with _rule_writer(environ) as connection:
        return rules.task_text(connection, environ, run_id)


def rule_submit(environ: Mapping[str, str], run_id: object, answer: object) -> dict:
    with _rule_writer(environ) as connection:
        return _envelope(rules.submit(connection, environ, run_id, answer))


def rule_results(environ: Mapping[str, str], root: object, rule_id: object = None, project_id: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(rules.results(connection, environ, root, _workspace_repos(connection, root), rule_id, project_id))


def skill_list(environ: Mapping[str, str], root: object) -> dict:
    root = _rule_root(environ, root)
    return _envelope({"skills": skills.read_skills(environ, root)})


def skill_get(environ: Mapping[str, str], root: object, skill_id: object) -> dict:
    return _envelope(skills.get_skill(environ, _rule_root(environ, root), skill_id))


def skill_save(environ: Mapping[str, str], root: object, skill: object) -> dict:
    root = _rule_root(environ, root)
    saved = skills.save_skill(environ, root, skill)
    return _envelope({**saved, "used_by": rules.rules_using_skill(environ, root, saved["id"])})  # those rules are drafts again: their version includes the skill


def skill_delete(environ: Mapping[str, str], root: object, skill_id: object) -> dict:
    root = _rule_root(environ, root)
    used = rules.rules_using_skill(environ, root, skill_id) if isinstance(skill_id, str) else []
    return _envelope(skills.delete_skill(environ, root, skill_id, used))

# -- local workforce definitions ---------------------------------------------------------------------------------

def workforce_scope_list(environ: Mapping[str, str], root: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"scopes": workforce.read_scopes(environ, root, connection)})


def workforce_scope_get(environ: Mapping[str, str], root: object, scope_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce.get_scope(environ, root, connection, scope_id))


def workforce_scope_save(environ: Mapping[str, str], root: object, scope: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.save_scope(environ, root, connection, scope))


def workforce_scope_delete(environ: Mapping[str, str], root: object, scope_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.delete_scope(environ, root, connection, scope_id))


def workforce_scope_copy(environ: Mapping[str, str], from_root: object, to_root: object, scope_id: object) -> dict:
    source = _rule_root(environ, from_root)
    target = _rule_root(environ, to_root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.copy_scope(environ, source, target, connection, scope_id))


def workforce_team_save(environ: Mapping[str, str], root: object, team: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.save_team(environ, root, connection, team))


def workforce_team_delete(environ: Mapping[str, str], root: object, team_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.delete_team(environ, root, connection, team_id))


def workforce_role_save(environ: Mapping[str, str], root: object, role: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.save_role(environ, root, connection, role))


def workforce_role_delete(environ: Mapping[str, str], root: object, role_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.delete_role(environ, root, connection, role_id))


def workforce_task_save(environ: Mapping[str, str], root: object, task: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.save_task(environ, root, connection, task))


def workforce_task_delete(environ: Mapping[str, str], root: object, task_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.delete_task(environ, root, connection, task_id))


def workforce_workflow_list(environ: Mapping[str, str], root: object, scope_id: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"workflows": workforce.list_workflows(environ, root, connection, scope_id)})


def workforce_workflow_get(environ: Mapping[str, str], root: object, workflow_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce.get_workflow(environ, root, connection, workflow_id))


def workforce_workflow_save(environ: Mapping[str, str], root: object, workflow: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.save_workflow(environ, root, connection, workflow))


def workforce_workflow_delete(environ: Mapping[str, str], root: object, workflow_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.delete_workflow(environ, root, connection, workflow_id))


def workforce_workflow_approve(environ: Mapping[str, str], root: object, workflow_id: object, digest: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce.approve_workflow(environ, root, connection, workflow_id, digest))


# -- local workforce employees -----------------------------------------------------------------------------------

def workforce_employee_list(environ: Mapping[str, str], root: object, scope_id: object, status: object = None) -> dict:
    root = _rule_root(environ, root)
    return _envelope(workforce_employees.list_employees(environ, root, scope_id, status))


def workforce_employee_get(environ: Mapping[str, str], root: object, employee_id: object) -> dict:
    root = _rule_root(environ, root)
    return _envelope(workforce_employees.get_employee(environ, root, employee_id))


def workforce_employee_save(environ: Mapping[str, str], root: object, employee: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_employees.save_employee(environ, root, connection, employee))


def workforce_employee_retire(environ: Mapping[str, str], root: object, employee_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_employees.retire_employee(environ, root, connection, employee_id))


# -- local workforce planning ------------------------------------------------------------------------------------

def workforce_project_plan(environ: Mapping[str, str], root: object, request: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_planning.plan_project(environ, root, connection, request))


def workforce_project_start(environ: Mapping[str, str], plan_id: object) -> dict:
    with _rule_writer(environ) as connection:
        return _envelope(workforce_planning.start_project(environ, connection, plan_id))


def workforce_project_list(environ: Mapping[str, str], root: object, scope_id: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"projects": workforce_planning.list_projects(connection, root, scope_id)})


def workforce_project_get(environ: Mapping[str, str], root: object, project_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_planning.get_project(connection, root, project_id))


def workforce_task_list(environ: Mapping[str, str], root: object, project_id: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"tasks": workforce_planning.list_tasks(connection, root, project_id)})


def workforce_task_get(environ: Mapping[str, str], root: object, task_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_planning.get_task(connection, root, task_id))


# -- local workforce briefs and runs -----------------------------------------------------------------------------

def workforce_task_brief(environ: Mapping[str, str], root: object, task_id: object, openspec_change: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_briefs.brief_task(environ, root, connection, task_id, openspec_change))


def workforce_task_work(environ: Mapping[str, str], root: object, task_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_briefs.task_work(environ, root, connection, task_id))


def workforce_run_start(environ: Mapping[str, str], root: object, task_id: object, harness: object, openspec_change: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_briefs.start_run(environ, root, connection, task_id, harness, openspec_change))


def workforce_run_submit(environ: Mapping[str, str], run_id: object, result: object) -> dict:
    with _rule_writer(environ) as connection:
        return _envelope(workforce_briefs.submit_run(environ, connection, run_id, result))


def workforce_run_cancel(environ: Mapping[str, str], root: object, run_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_briefs.cancel_run(environ, root, connection, run_id))


def workforce_run_list(environ: Mapping[str, str], root: object, task_id: object = None, project_id: object = None, limit: object = 100) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"runs": workforce_briefs.list_runs(connection, root, task_id, project_id, limit)})


def workforce_run_get(environ: Mapping[str, str], root: object, run_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_briefs.get_run(connection, root, run_id))


# -- local workforce portfolio -----------------------------------------------------------------------------------

def workforce_portfolio_list(environ: Mapping[str, str], root: object, limit: object = 100) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_portfolio.list_portfolio(environ, root, connection, limit))


def workforce_portfolio_get(environ: Mapping[str, str], root: object, scope_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_portfolio.get_portfolio(environ, root, connection, scope_id))


# -- local workforce sprints and reports (chakra parity) ---------------------------------------------------------

def workforce_sprint_create(environ: Mapping[str, str], root: object, sprint: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_sprints.create_sprint(environ, root, connection, sprint))


def workforce_sprint_list(environ: Mapping[str, str], root: object, scope_id: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope({"sprints": workforce_sprints.list_sprints(connection, root, scope_id)})


def workforce_sprint_start(environ: Mapping[str, str], root: object, sprint_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_sprints.start_sprint(connection, root, sprint_id))


def workforce_sprint_close(environ: Mapping[str, str], root: object, sprint_id: object, carry_to: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_sprints.close_sprint(connection, root, sprint_id, carry_to))


def workforce_task_plan(environ: Mapping[str, str], root: object, task_id: object, sprint_id: object = None,
                        estimate_h: object = None, priority: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_sprints.plan_task(connection, root, task_id, sprint_id, estimate_h, priority))


def workforce_report_timesheet(environ: Mapping[str, str], root: object, group_by: object = "person",
                               from_date: object = None, to_date: object = None) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_sprints.timesheet_report(connection, root, group_by, from_date, to_date))


def workforce_report_sprint(environ: Mapping[str, str], root: object, sprint_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_sprints.sprint_report(connection, root, sprint_id))


# -- chakra bundle export/import ---------------------------------------------------------------------------------

def workforce_bundle_export(environ: Mapping[str, str], root: object, scope_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_bundle.export_bundle(environ, root, connection, scope_id))


def workforce_bundle_import(environ: Mapping[str, str], root: object, bundle: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_bundle.import_bundle(environ, root, connection, bundle))


# -- opt-in chakra cli sync --------------------------------------------------------------------------------------

def workforce_chakra_status(environ: Mapping[str, str], root: object, scope_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_reader(environ) as connection:
        return _envelope(workforce_chakra_sync.chakra_status(environ, root, connection, scope_id))


def workforce_chakra_push(environ: Mapping[str, str], root: object, scope_id: object, app_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_chakra_sync.chakra_push(environ, root, connection, scope_id, app_id))


def workforce_chakra_pull(environ: Mapping[str, str], root: object, scope_id: object, app_id: object) -> dict:
    root = _rule_root(environ, root)
    with _rule_writer(environ) as connection:
        return _envelope(workforce_chakra_sync.chakra_pull(environ, root, connection, scope_id, app_id))

