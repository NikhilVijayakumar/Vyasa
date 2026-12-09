"""`vyasa workforce ...`: local scopes, teams, roles, task templates and workflows from the command line."""
from __future__ import annotations

import json
import os
import sys
from collections.abc import Mapping
from typing import TextIO

from vyasa.application import operations
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workspace_config import ConfigError

MAX_INPUT = 256 * 1024


def add_parser(commands) -> None:
    workforce = commands.add_parser("workforce", help="local workforce definitions: scopes, teams, roles, task templates and workflows")
    groups = workforce.add_subparsers(dest="workforce_operation", required=True)

    def group(name: str, help_text: str):
        parser = groups.add_parser(name, help=help_text)
        return parser.add_subparsers(dest="workforce_action", required=True)

    def make(actions, name: str, help_text: str, *flags: str, optional: tuple[str, ...] = ()):
        parser = actions.add_parser(name, help=help_text)
        for flag in flags:
            parser.add_argument("--" + flag, required=True)
        for flag in optional:
            parser.add_argument("--" + flag)
        return parser

    scope = group("scope", "scopes with an objective, technologies and project links")
    make(scope, "list", "list the scopes of a workspace", "root")
    make(scope, "get", "show one scope with its teams, roles, tasks and workflows", "root", "id")
    make(scope, "save", "save a scope from a JSON file or standard input with --file -", "root", "file")
    make(scope, "delete", "delete a scope and its definitions", "root", "id")
    make(scope, "copy", "copy a scope from another configured workspace", "from-root", "to-root", "id")

    team = group("team", "teams with ordered stages")
    make(team, "save", "save a team from JSON in a file or on standard input", "root", "file")
    make(team, "delete", "delete a team no task template uses", "root", "id")

    role = group("role", "reusable role templates")
    make(role, "save", "save a role template from JSON in a file or on standard input", "root", "file")
    make(role, "delete", "delete a role no task template uses", "root", "id")

    task = group("task", "reusable task templates and planned project tasks")
    make(task, "save", "save a task template from JSON in a file or on standard input", "root", "file")
    make(task, "delete", "delete a task template no workflow uses", "root", "id")
    make(task, "list", "list planned project tasks", "root", optional=("project",))
    make(task, "get", "show one planned project task", "root", "id")
    make(task, "brief", "assemble a bounded brief for a task", "root", "id", optional=("openspec-change",))
    make(task, "work", "show the joined work record for a task", "root", "id")
    t_plan = make(task, "plan", "assign a planned task to a sprint, estimate, or priority", "root", "id", optional=("sprint",))
    t_plan.add_argument("--estimate", type=float)
    t_plan.add_argument("--priority", type=int)

    workflow = group("workflow", "ordered task templates with an approval")
    make(workflow, "list", "list workflows", "root", optional=("scope",))
    make(workflow, "get", "show one workflow with its steps and status", "root", "id")
    make(workflow, "save", "save a workflow from JSON in a file or on standard input", "root", "file")
    make(workflow, "delete", "delete a workflow", "root", "id")
    make(workflow, "approve", "approve the exact version of a workflow", "root", "id", "hash")

    employee = group("employee", "local AI employees instantiating a role in a team")
    make(employee, "list", "list employees in a scope", "root", "scope", optional=("status",))
    make(employee, "get", "show one employee with skills, knowledge paths and status", "root", "id")
    make(employee, "save", "save an employee from JSON in a file or on standard input", "root", "file")
    make(employee, "retire", "retire an employee without deleting its record or history", "root", "id")

    project = group("project", "preview and start local workforce projects from approved workflows")
    make(project, "plan", "preview a project plan from an approved workflow", "root", "file")
    make(project, "start", "confirm a plan and create its project and tasks", "plan")
    make(project, "list", "list started workforce projects", "root", optional=("scope",))
    make(project, "get", "show one started workforce project with its tasks", "root", "id")

    run_group = group("run", "explicit local runs for planned workforce tasks")
    make(run_group, "start", "start a local run for a task without launching an agent", "root", "id", "harness", optional=("openspec-change",))
    make(run_group, "submit", "submit an untrusted agent result for a running run", "run", "file")
    make(run_group, "cancel", "cancel a running run and return the task to pending", "root", "id")
    run_list = make(run_group, "list", "list workforce runs", "root", optional=("task", "project"))
    run_list.add_argument("--limit", type=int, default=100)
    make(run_group, "get", "show one workforce run including output text", "root", "id")

    portfolio = group("portfolio", "read-only portfolio projection over scopes, links, roles, workflows and tasks")
    p_list = make(portfolio, "list", "list scope portfolio summaries", "root")
    p_list.add_argument("--limit", type=int, default=100)
    make(portfolio, "get", "show one scope portfolio with gaps and missing evidence", "root", "id")

    sprint = group("sprint", "local sprints and unfinished task rollover")
    make(sprint, "create", "create a planned sprint from JSON", "root", "file")
    make(sprint, "list", "list sprints", "root", optional=("scope",))
    make(sprint, "start", "start a planned sprint", "root", "id")
    make(sprint, "close", "close a sprint and optionally roll unfinished tasks forward", "root", "id", optional=("carry-to",))

    report = group("report", "read-only timesheet and sprint rollups")
    r_ts = make(report, "timesheet", "summarize logged hours and tokens", "root", optional=("from", "to"))
    r_ts.add_argument("--group-by", default="person")
    make(report, "sprint", "summarize sprint estimates, hours, and tokens", "root", "id")

    bundle = group("bundle", "versioned Chakra/Samanvaya/Yojana/Kaala bundle export and import")
    make(bundle, "export", "export a scope as a chakra-bundle/1 JSON payload", "root", "scope")
    make(bundle, "import", "import a chakra-bundle/1 JSON payload with quarantine reporting", "root", "file")

    chakra = group("chakra", "opt-in sync with a configured Chakra CLI")
    make(chakra, "status", "check Chakra sync configuration and pending runs", "root", "scope")
    make(chakra, "push", "push unsynced definitions, projects, sprints, tasks, and runs to Chakra", "root", "scope", "app")
    make(chakra, "pull", "pull Samanvaya definitions from Chakra with quarantine reporting", "root", "scope", "app")


def _json(path: str | None, stdin: TextIO) -> object:
    try:
        text = open(path, encoding="utf-8").read(MAX_INPUT + 1) if path and path != "-" else stdin.read(MAX_INPUT + 1)
    except OSError as error:
        raise IndexStoreError(INVALID_INPUT, "The file could not be read.") from error
    if len(text) > MAX_INPUT:
        raise IndexStoreError(INVALID_INPUT, "The input is too large.")
    try:
        return json.loads(text)
    except ValueError as error:
        raise IndexStoreError(INVALID_INPUT, "The input is not valid JSON.") from error


def _call(env, args, stdin: TextIO) -> dict:
    group, action = args.workforce_operation, args.workforce_action
    if group == "scope":
        return {
            "list": lambda: operations.workforce_scope_list(env, args.root),
            "get": lambda: operations.workforce_scope_get(env, args.root, args.id),
            "save": lambda: operations.workforce_scope_save(env, args.root, _json(args.file, stdin)),
            "delete": lambda: operations.workforce_scope_delete(env, args.root, args.id),
            "copy": lambda: operations.workforce_scope_copy(env, args.from_root, args.to_root, args.id),
        }[action]()
    if group == "team":
        return {
            "save": lambda: operations.workforce_team_save(env, args.root, _json(args.file, stdin)),
            "delete": lambda: operations.workforce_team_delete(env, args.root, args.id),
        }[action]()
    if group == "role":
        return {
            "save": lambda: operations.workforce_role_save(env, args.root, _json(args.file, stdin)),
            "delete": lambda: operations.workforce_role_delete(env, args.root, args.id),
        }[action]()
    if group == "task":
        return {
            "save": lambda: operations.workforce_task_save(env, args.root, _json(args.file, stdin)),
            "delete": lambda: operations.workforce_task_delete(env, args.root, args.id),
            "list": lambda: operations.workforce_task_list(env, args.root, args.project),
            "get": lambda: operations.workforce_task_get(env, args.root, args.id),
            "brief": lambda: operations.workforce_task_brief(env, args.root, args.id, args.openspec_change),
            "work": lambda: operations.workforce_task_work(env, args.root, args.id),
            "plan": lambda: operations.workforce_task_plan(env, args.root, args.id, args.sprint, args.estimate, args.priority),
        }[action]()
    if group == "employee":
        return {
            "list": lambda: operations.workforce_employee_list(env, args.root, args.scope, args.status),
            "get": lambda: operations.workforce_employee_get(env, args.root, args.id),
            "save": lambda: operations.workforce_employee_save(env, args.root, _json(args.file, stdin)),
            "retire": lambda: operations.workforce_employee_retire(env, args.root, args.id),
        }[action]()
    if group == "project":
        return {
            "plan": lambda: operations.workforce_project_plan(env, args.root, _json(args.file, stdin)),
            "start": lambda: operations.workforce_project_start(env, args.plan),
            "list": lambda: operations.workforce_project_list(env, args.root, args.scope),
            "get": lambda: operations.workforce_project_get(env, args.root, args.id),
        }[action]()
    if group == "run":
        return {
            "start": lambda: operations.workforce_run_start(env, args.root, args.id, args.harness, args.openspec_change),
            "submit": lambda: operations.workforce_run_submit(env, args.run, _json(args.file, stdin)),
            "cancel": lambda: operations.workforce_run_cancel(env, args.root, args.id),
            "list": lambda: operations.workforce_run_list(env, args.root, args.task, args.project, args.limit),
            "get": lambda: operations.workforce_run_get(env, args.root, args.id),
        }[action]()
    if group == "portfolio":
        return {
            "list": lambda: operations.workforce_portfolio_list(env, args.root, args.limit),
            "get": lambda: operations.workforce_portfolio_get(env, args.root, args.id),
        }[action]()
    if group == "sprint":
        return {
            "create": lambda: operations.workforce_sprint_create(env, args.root, _json(args.file, stdin)),
            "list": lambda: operations.workforce_sprint_list(env, args.root, args.scope),
            "start": lambda: operations.workforce_sprint_start(env, args.root, args.id),
            "close": lambda: operations.workforce_sprint_close(env, args.root, args.id, args.carry_to),
        }[action]()
    if group == "report":
        return {
            "timesheet": lambda: operations.workforce_report_timesheet(env, args.root, args.group_by, getattr(args, "from", None), args.to),
            "sprint": lambda: operations.workforce_report_sprint(env, args.root, args.id),
        }[action]()
    if group == "bundle":
        return {
            "export": lambda: operations.workforce_bundle_export(env, args.root, args.scope),
            "import": lambda: operations.workforce_bundle_import(env, args.root, _json(args.file, stdin)),
        }[action]()
    if group == "chakra":
        return {
            "status": lambda: operations.workforce_chakra_status(env, args.root, args.scope),
            "push": lambda: operations.workforce_chakra_push(env, args.root, args.scope, args.app),
            "pull": lambda: operations.workforce_chakra_pull(env, args.root, args.scope, args.app),
        }[action]()
    return {
        "list": lambda: operations.workforce_workflow_list(env, args.root, args.scope),
        "get": lambda: operations.workforce_workflow_get(env, args.root, args.id),
        "save": lambda: operations.workforce_workflow_save(env, args.root, _json(args.file, stdin)),
        "delete": lambda: operations.workforce_workflow_delete(env, args.root, args.id),
        "approve": lambda: operations.workforce_workflow_approve(env, args.root, args.id, args.hash),
    }[action]()


def run(args, environ: Mapping[str, str] | None, out: TextIO, stdin: TextIO | None = None) -> int:
    from vyasa.adapters.cli.main import INDEX, OK
    env = os.environ if environ is None else environ
    try:
        out.write(json.dumps(_call(env, args, stdin or sys.stdin)) + "\n")
        return OK
    except (IndexStoreError, ConfigError) as error:
        code = error.code if isinstance(error, IndexStoreError) else INVALID_INPUT
        out.write(json.dumps({"error": {"code": code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
        return INDEX
