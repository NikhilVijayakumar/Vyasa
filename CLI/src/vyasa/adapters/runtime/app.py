"""The Vyasa backend as an AdharaSutra application: one action per operation.

Results keep the shared envelope (``schema_version``, ``data``). A failure keeps its stable Vyasa code as the protocol
error ``code``; the framework labels such codes with the category ``internal``, so callers key on ``code`` alone.
"""

from __future__ import annotations

import os
from collections.abc import Callable, Mapping

from nikhi.adhara_sutra import Application, ProtocolError

from vyasa import __version__
from vyasa.adapters.runtime import scan_job
from vyasa.application import advisories, delivery, operations, principles, products, quality_report
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workspace_config import ConfigError

SEARCH_FIELDS = ("query", "state", "provider", "identity_status", "language", "language_status", "documentation_only",
                 "has_code", "has_documentation", "marker", "marker_state", "technology", "workspace", "activity", "sort", "limit", "cursor")
USAGE_FIELDS = operations.usage.QUERY_FIELDS
RELATED_FIELDS = ("relationship_types", "limit", "cursor")


def _fields(allowed: tuple[str, ...] = (), required: tuple[str, ...] = ()) -> Callable[[dict], dict]:
    """A payload check: only the allowed names, every required one present."""

    def check(payload: dict) -> dict:
        unknown = sorted(set(payload) - set(allowed) - set(required))
        if unknown:
            raise ValueError("Unknown input: " + ", ".join(unknown))
        missing = [name for name in required if name not in payload]
        if missing:
            raise ValueError("Missing input: " + ", ".join(missing))
        return payload

    return check


def _failure(error: Exception) -> ProtocolError:
    if isinstance(error, IndexStoreError):
        return ProtocolError(error.code, str(error).split(": ", 1)[-1])
    return ProtocolError(INVALID_INPUT, str(error))


def create_app(environ: Mapping[str, str] | None = None, name: str = "vyasa") -> Application:
    env = os.environ if environ is None else environ
    app = Application(name, __version__)  # names are unique among live objects; tests pass their own

    def action(name: str, run: Callable[[dict], dict], allowed: tuple[str, ...] = (), required: tuple[str, ...] = ()) -> None:
        @app.action(name, validate=_fields(allowed, required))
        def handler(payload, context):  # noqa: ARG001 - the framework passes both
            """Vyasa operation."""
            try:
                return run(payload)
            except (IndexStoreError, ConfigError) as error:
                raise _failure(error) from None

    def search(p: dict) -> dict:
        filters = dict(p)
        if "sort" in filters:
            filters["sort_order"] = filters.pop("sort")
        return operations.search_projects(env, **filters)

    action("backend.version", lambda p: operations.backend_version())
    action("backend.capabilities", lambda p: operations.capabilities())
    action("technology.list", lambda p: operations.technologies())
    action("workspace.list", lambda p: operations.workspaces(env))
    action("index.status", lambda p: operations.index_status(env))
    action("project.search", search, SEARCH_FIELDS)
    action("project.get", lambda p: operations.get_project(env, p["project_id"]), required=("project_id",))
    action("project.checkouts", lambda p: operations.project_checkouts(env, p["project_id"]), required=("project_id",))
    action("delivery.view", lambda p: delivery.view(env, p["project_id"], p.get("user", "local"), p.get("add"), p.get("remove")), ("user", "add", "remove"), ("project_id",))
    action("delivery.link", lambda p: delivery.link(env, p["project_id"], p["studio_project"]), required=("project_id", "studio_project"))
    action("delivery.add_time", lambda p: delivery.add_time(env, p["project_id"], p["user"], p["seconds"]), required=("project_id", "user", "seconds"))
    action("product.list", lambda p: products.listing(env))
    action("product.link", lambda p: products.link(env, p["product"], p["project_id"], p["name"]), required=("product", "project_id", "name"))
    action("product.approve", lambda p: products.approve(env, p["product"], p["project_id"], p["stacks"], p["employees"], p["user"]), required=("product", "project_id", "stacks", "employees", "user"))
    action("principle.list", lambda p: principles.sources(env))
    action("principle.get", lambda p: principles.get(env, p["project_id"], p["aspect"]), required=("project_id", "aspect"))
    action("principle.save", lambda p: principles.save(env, p["project_id"], p["aspect"], p["fields"], p["base_hash"]), required=("project_id", "aspect", "fields", "base_hash"))
    action("principle.review", lambda p: principles.review(env, str(p.get("done") or "")), ("done",))
    action("principle.amend", lambda p: principles.amend(env, p["changes"]), required=("changes",))
    action("principle.advisories", lambda p: advisories.report(env))
    action("principle.report", lambda p: quality_report.write(env, p["project_id"]), required=("project_id",))
    action("principle.references", lambda p: principles.references(env, p["project_id"], p["aspect"]), required=("project_id", "aspect"))
    action("principle.audit", lambda p: principles.audit(env, p["project_id"], p.get("aspect", "")), ("aspect",), ("project_id",))
    action("delivery.create_repository", lambda p: delivery.create_repository(env, p["root"], p["name"], p["stacks"]), required=("root", "name", "stacks"))
    action("project.dependencies", lambda p: operations.project_dependencies(env, p["project_id"]), required=("project_id",))
    action("project.context", lambda p: operations.project_context(env, p["project_id"]), required=("project_id",))
    action("project.report", lambda p: operations.project_report(env, p["project_id"], p.get("section")),
           ("section",), ("project_id",))
    action("project.related",
           lambda p: operations.related_projects(env, p["project_id"], **{k: v for k, v in p.items() if k != "project_id"}),
           RELATED_FIELDS, ("project_id",))
    action("workspace.add", lambda p: operations.workspace_add(env, p["root"]), required=("root",))
    action("workspace.remove", lambda p: operations.workspace_remove(env, p["root"]), required=("root",))
    action("workspace.set_name", lambda p: operations.workspace_set_name(env, p["root"], p["name"]), required=("root", "name"))
    action("workspace.set_profile", lambda p: operations.workspace_set_profile(env, p["root"], p["focus"], p["look_for"], p["agents"]), required=("root", "focus", "look_for", "agents"))
    action("workspace.set_activity_days", lambda p: operations.workspace_set_activity_days(env, p["root"], p["days"]), required=("root", "days"))
    action("skill.list", lambda p: operations.skill_list(env, p["root"]), required=("root",))
    action("skill.get", lambda p: operations.skill_get(env, p["root"], p["id"]), required=("root", "id"))
    action("skill.save", lambda p: operations.skill_save(env, p["root"], p["skill"]), required=("root", "skill"))
    action("skill.delete", lambda p: operations.skill_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.scope.list", lambda p: operations.workforce_scope_list(env, p["root"]), required=("root",))
    action("workforce.scope.get", lambda p: operations.workforce_scope_get(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.scope.save", lambda p: operations.workforce_scope_save(env, p["root"], p["scope"]), required=("root", "scope"))
    action("workforce.scope.delete", lambda p: operations.workforce_scope_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.scope.copy", lambda p: operations.workforce_scope_copy(env, p["from_root"], p["to_root"], p["scope_id"]),
           required=("from_root", "to_root", "scope_id"))
    action("workforce.team.save", lambda p: operations.workforce_team_save(env, p["root"], p["team"]), required=("root", "team"))
    action("workforce.team.delete", lambda p: operations.workforce_team_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.role.save", lambda p: operations.workforce_role_save(env, p["root"], p["role"]), required=("root", "role"))
    action("workforce.role.delete", lambda p: operations.workforce_role_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.task.save", lambda p: operations.workforce_task_save(env, p["root"], p["task"]), required=("root", "task"))
    action("workforce.task.delete", lambda p: operations.workforce_task_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.workflow.list", lambda p: operations.workforce_workflow_list(env, p["root"], p.get("scope_id")),
           ("scope_id",), ("root",))
    action("workforce.workflow.get", lambda p: operations.workforce_workflow_get(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.workflow.save", lambda p: operations.workforce_workflow_save(env, p["root"], p["workflow"]), required=("root", "workflow"))
    action("workforce.workflow.delete", lambda p: operations.workforce_workflow_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.workflow.approve", lambda p: operations.workforce_workflow_approve(env, p["root"], p["id"], p["hash"]),
           required=("root", "id", "hash"))
    action("workforce.employee.list", lambda p: operations.workforce_employee_list(env, p["root"], p["scope_id"], p.get("status")),
           ("status",), ("root", "scope_id"))
    action("workforce.employee.get", lambda p: operations.workforce_employee_get(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.employee.save", lambda p: operations.workforce_employee_save(env, p["root"], p["employee"]), required=("root", "employee"))
    action("workforce.employee.retire", lambda p: operations.workforce_employee_retire(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.project.plan", lambda p: operations.workforce_project_plan(env, p["root"], p["plan"]), required=("root", "plan"))
    action("workforce.project.start", lambda p: operations.workforce_project_start(env, p["plan_id"]), required=("plan_id",))
    action("workforce.project.list", lambda p: operations.workforce_project_list(env, p["root"], p.get("scope_id")),
           ("scope_id",), ("root",))
    action("workforce.project.get", lambda p: operations.workforce_project_get(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.task.list", lambda p: operations.workforce_task_list(env, p["root"], p.get("project_id")),
           ("project_id",), ("root",))
    action("workforce.task.get", lambda p: operations.workforce_task_get(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.task.brief", lambda p: operations.workforce_task_brief(env, p["root"], p["id"], p.get("openspec_change")),
           ("openspec_change",), ("root", "id"))
    action("workforce.task.work", lambda p: operations.workforce_task_work(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.run.start", lambda p: operations.workforce_run_start(env, p["root"], p["id"], p["harness"], p.get("openspec_change")),
           ("openspec_change",), ("root", "id", "harness"))
    action("workforce.run.submit", lambda p: operations.workforce_run_submit(env, p["run_id"], p["result"]), required=("run_id", "result"))
    action("workforce.run.cancel", lambda p: operations.workforce_run_cancel(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.run.list", lambda p: operations.workforce_run_list(env, p["root"], p.get("task_id"), p.get("project_id"), p.get("limit", 100)),
           ("task_id", "project_id", "limit"), ("root",))
    action("workforce.run.get", lambda p: operations.workforce_run_get(env, p["root"], p["id"]), required=("root", "id"))
    action("workforce.portfolio.list", lambda p: operations.workforce_portfolio_list(env, p["root"], p.get("limit", 100)),
           ("limit",), ("root",))
    action("workforce.portfolio.get", lambda p: operations.workforce_portfolio_get(env, p["root"], p["scope_id"]),
           required=("root", "scope_id"))
    action("workforce.sprint.create", lambda p: operations.workforce_sprint_create(env, p["root"], p["sprint"]),
           required=("root", "sprint"))
    action("workforce.sprint.list", lambda p: operations.workforce_sprint_list(env, p["root"], p.get("scope_id")),
           ("scope_id",), ("root",))
    action("workforce.sprint.start", lambda p: operations.workforce_sprint_start(env, p["root"], p["id"]),
           required=("root", "id"))
    action("workforce.sprint.close", lambda p: operations.workforce_sprint_close(env, p["root"], p["id"], p.get("carry_to")),
           ("carry_to",), ("root", "id"))
    action("workforce.task.plan", lambda p: operations.workforce_task_plan(
        env, p["root"], p["id"], p.get("sprint_id"), p.get("estimate_h"), p.get("priority")),
        ("sprint_id", "estimate_h", "priority"), ("root", "id"))
    action("workforce.report.timesheet", lambda p: operations.workforce_report_timesheet(
        env, p["root"], p.get("group_by", "person"), p.get("from"), p.get("to")),
        ("group_by", "from", "to"), ("root",))
    action("workforce.report.sprint", lambda p: operations.workforce_report_sprint(env, p["root"], p["id"]),
           required=("root", "id"))
    action("workforce.bundle.export", lambda p: operations.workforce_bundle_export(env, p["root"], p["scope_id"]),
           required=("root", "scope_id"))
    action("workforce.bundle.import", lambda p: operations.workforce_bundle_import(env, p["root"], p["bundle"]),
           required=("root", "bundle"))
    action("workforce.chakra.status", lambda p: operations.workforce_chakra_status(env, p["root"], p["scope_id"]),
           required=("root", "scope_id"))
    action("workforce.chakra.push", lambda p: operations.workforce_chakra_push(env, p["root"], p["scope_id"], p["app_id"]),
           required=("root", "scope_id", "app_id"))
    action("workforce.chakra.pull", lambda p: operations.workforce_chakra_pull(env, p["root"], p["scope_id"], p["app_id"]),
           required=("root", "scope_id", "app_id"))
    action("rule.list", lambda p: operations.rule_list(env, p["root"]), required=("root",))
    action("rule.get", lambda p: operations.rule_get(env, p["root"], p["id"]), required=("root", "id"))
    action("rule.save", lambda p: operations.rule_save(env, p["root"], p["rule"]), required=("root", "rule"))
    action("rule.delete", lambda p: operations.rule_delete(env, p["root"], p["id"]), required=("root", "id"))
    action("rule.approve", lambda p: operations.rule_approve(env, p["root"], p["id"], p["hash"]), required=("root", "id", "hash"))
    action("rule.author.start", lambda p: operations.rule_author_start(env, p["root"], p["description"], p.get("agent")), ("agent",), ("root", "description"))
    action("rule.run.plan", lambda p: operations.rule_run_plan(env, p["root"], p["rule_ids"], p.get("project_ids"), p["agent"]), ("project_ids",), ("root", "rule_ids", "agent"))
    action("rule.run.start", lambda p: operations.rule_run_start(env, p["plan_id"]), required=("plan_id",))
    action("rule.run.next", lambda p: operations.rule_run_next(env, p["root"]), required=("root",))
    action("rule.run.cancel", lambda p: operations.rule_run_cancel(env, p["root"]), required=("root",))
    action("rule.run.list", lambda p: operations.rule_run_list(env, p["root"], p.get("limit", 100)), ("limit",), ("root",))
    action("rule.results", lambda p: operations.rule_results(env, p["root"], p.get("rule_id"), p.get("project_id")), ("rule_id", "project_id"), ("root",))
    action("project.set_activity", lambda p: operations.set_activity(env, p["project_id"], p["activity"]),
           required=("project_id", "activity"))
    action("analysis.repos", lambda p: operations.analysis_repos(env, **p), operations.analysis.FILTERS + ("limit", "cursor"))
    action("usage.refresh", lambda p: operations.usage_refresh(env))
    action("usage.summary", lambda p: operations.usage_summary(env))
    action("usage.query", lambda p: operations.usage_query(env, **p), USAGE_FIELDS)
    action("profile.guide", lambda p: operations.profile_guide())
    action("report.template", lambda p: operations.report_template(env))

    @app.job("scan")
    async def scan(payload, context):
        """Scan the configured workspace roots, or one root, or one project."""
        return await scan_job.scan_job(env, payload, context)

    @app.action("scan.run", validate=_fields(("workspace", "project_id")))
    def submit_scan(payload, context):
        """Start a scan as a job; progress arrives as scan.progress events."""
        try:
            scan_job.preflight(env, payload)
        except (IndexStoreError, ConfigError) as error:
            raise _failure(error) from None
        return {"schema_version": "1", "data": {"job_id": context.jobs.submit("scan", payload)}}

    return app
