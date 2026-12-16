"""The ``vyasa`` command line: ``scan`` updates the index, ``profile-context`` prints what is known about one repository."""

from __future__ import annotations

import argparse
import contextlib
import io
import json
from importlib.metadata import PackageNotFoundError, version
from dataclasses import replace
from pathlib import Path
import os
import sys
from collections.abc import Mapping, Sequence
from typing import TextIO

from vyasa import __version__
from vyasa.adapters.sqlite.database import open_index
from vyasa.application import analysis, codegraph, conformance, operations, principles, profile_context, team
from vyasa.application.operations import selected_root
from vyasa.application import query as queries
from vyasa.application.configuration.workspace import load_workspace_config, check_roots, data_directory
from vyasa.application.configuration.workspace_names import read_name, write_name
from vyasa.adapters.cli import rule_command, workforce_command
from vyasa.application.configuration.workspace_add import add_workspace
from vyasa.application.indexing.scan import RootResult, scan_workspace
from vyasa.application.indexing.project_scan import scan_project
from vyasa.application.scanning.frameworks import default_registry
from vyasa.application.indexing.store import index_path
from vyasa.domain.index import IN_PROGRESS, INTERNAL_ERROR, UNAVAILABLE, INVALID_INPUT, IndexStoreError
from vyasa.domain.workspace_config import ConfigError, NotConfigured

OK, PARTIAL, USAGE, BUSY, INDEX = 0, 1, 2, 3, 4
EXAMPLE = '[workspace]\nroots = ["~/work", "/data/projects"]'
COUNT_ORDER = ("added", "attached", "updated", "unchanged", "restored", "missing", "inaccessible", "conflicts")


def _counts(result: RootResult) -> str:
    counts = result.stored.counts
    parts = [f"{counts[key]} {key}" for key in COUNT_ORDER if counts.get(key)]
    return ", ".join(parts) or "nothing to store"


def _root_lines(result: RootResult) -> list[str]:
    run = result.run
    found = len(run.repositories)
    head = f"{result.root}: {result.stored.status} - {found} repositories ({_counts(result)})"
    lines = [head]
    if run.status == "failed" and run.issues:
        lines.append(f"  could not scan: {run.issues[0].reason}")
    elif run.issues:
        lines.append(f"  {len(run.issues) + run.issues_omitted} directories could not be read")
    lines += [f"  skipped {w.reason} x{w.count}: {w.advice}" for w in run.warnings]
    return lines


def scan(config_path: str | None, environ: Mapping[str, str], out: TextIO, err: TextIO, workspace: str | None = None) -> int:
    try:
        config = load_workspace_config(config_path, environ)
    except ConfigError as error:
        err.write("The configuration is invalid:\n" + "".join(f"  {problem}\n" for problem in error.problems))
        return USAGE
    if isinstance(config, NotConfigured):
        err.write(f"Nothing to scan: {config.reason}.\nList your workspace roots in config.toml, for example:\n{EXAMPLE}\n")
        return USAGE

    if workspace is not None:
        try:
            config = replace(config, roots=(selected_root(config, workspace),))
        except IndexStoreError as error:
            err.write(f"{error}\n")
            return USAGE

    index_file = index_path(environ)
    created = not index_file.exists()
    try:
        connection = open_index(index_file)
    except IndexStoreError as error:
        err.write(f"{error}\n")
        return INDEX
    try:
        out.write(f"Scanning {len(config.roots)} workspace root(s) from {config.source}\n")
        for warning in config.warnings:
            out.write(f"  note: {warning}\n")
        try:
            results = scan_workspace(config, connection, owner=f"cli-{os.getpid()}")
        except IndexStoreError as error:
            err.write(f"{error}\n")
            return BUSY if error.code == IN_PROGRESS else INDEX
        for result in results:
            out.write("\n".join(_root_lines(result)) + "\n")
        total = connection.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
    finally:
        connection.close()
    if created:
        out.write("Created the index.\n")
    out.write(f"Indexed {total} projects in {index_file}.\n")
    return OK if all(r.stored.status == "completed" for r in results) else PARTIAL


def project_scan_command(project_id: str, config_path: str | None, environ: Mapping[str, str], out: TextIO) -> int:
    def error(code: str, message: str, exit_code: int) -> int:
        out.write(json.dumps({"error": {"code": code, "message": message}}) + "\n")
        return exit_code

    if not project_id or len(project_id) > 200:
        return error("INVALID_INPUT", "Invalid project identifier.", USAGE)
    try:
        config = load_workspace_config(config_path, environ)
    except ConfigError:
        return error("CONFIG_INVALID", "The workspace configuration is invalid.", USAGE)
    if isinstance(config, NotConfigured):
        return error("CONFIG_NOT_FOUND", "The workspace configuration is unavailable.", USAGE)
    path = index_path(environ)
    if not path.is_file():
        return error(UNAVAILABLE, "The index is unavailable.", INDEX)
    try:
        connection = open_index(path)
        try:
            result = scan_project(config, connection, project_id, owner=f"cli-{os.getpid()}")
        finally:
            connection.close()
    except IndexStoreError as exc:
        exit_code = BUSY if exc.code == IN_PROGRESS else USAGE if exc.code in (INVALID_INPUT, "PROJECT_NOT_FOUND") else INDEX
        return error(exc.code, "The project scan could not be completed.", exit_code)
    except Exception:
        return error(INTERNAL_ERROR, "The project scan could not be completed.", INDEX)
    out.write(json.dumps({"schema_version": "1", "data": result}) + "\n")
    return OK if result["status"] == "completed" else PARTIAL


def profile_context_command(path: str, out: TextIO, err: TextIO) -> int:
    """Print the context bundle of one repository from a live read-only scan. Nothing is written anywhere."""
    try:
        bundle = profile_context.live_context(path)
    except profile_context.NotAProject as error:
        err.write(f"{error}\n")
        return USAGE
    except Exception:  # noqa: BLE001 - never show repository text
        err.write("The profile context could not be produced because of an internal error.\n")
        return INDEX
    out.write(json.dumps(bundle, indent=2, sort_keys=True) + "\n")
    return OK


def indexed_query(args: argparse.Namespace, environ: Mapping[str, str], out: TextIO) -> int:
    """Run one fixed indexed query; never create or update the index."""
    if args.operation in ("capabilities", "version", "technologies"):
        try:
            out.write(json.dumps(getattr(operations, "backend_version" if args.operation == "version" else args.operation)()) + "\n")
            return OK
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
    workspace = None
    if args.operation == "workspaces" or (args.operation in ("search", "analysis") and args.workspace is not None):
        try:
            config = load_workspace_config(None, environ)
            if isinstance(config, NotConfigured):
                raise IndexStoreError(UNAVAILABLE, config.reason)
            if args.operation == "workspaces":
                out.write(json.dumps(operations.workspaces(environ)) + "\n")
                return OK
            workspace = str(selected_root(config, args.workspace))
        except (IndexStoreError, ConfigError) as error:
            out.write(json.dumps({"error": {"code": INVALID_INPUT, "message": str(error)}}) + "\n")
            return INDEX
    try:
        if args.operation == "status":
            result = operations.index_status(environ)
        elif args.operation == "search":
            result = operations.read(environ, queries.search_projects, query=args.query, technology=args.technology,
                                     limit=args.limit, cursor=args.cursor, workspace=workspace, activity=args.activity,
                                     sort_order=args.sort)
        elif args.operation == "analysis":
            result = operations.read(environ, analysis.list_repos, workspace=workspace, limit=args.limit, cursor=args.cursor)
        elif args.operation == "project":
            result = operations.get_project(environ, args.project_id)
        elif args.operation == "dependencies":
            result = operations.project_dependencies(environ, args.project_id)
        elif args.operation == "context":
            result = operations.project_context(environ, args.project_id)
        else:
            result = operations.project_report(environ, args.project_id)
    except IndexStoreError as error:
        out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
        return INDEX
    except Exception:  # noqa: BLE001 - do not expose untrusted data or internal exceptions
        out.write(json.dumps({"error": {"code": INTERNAL_ERROR, "message": "The query could not be completed."}}) + "\n")
        return INDEX
    out.write(json.dumps(result, ensure_ascii=True) + "\n")
    return OK


def name_workspace(root: str, name: str, environ: Mapping[str, str], out: TextIO) -> int:
    try:
        out.write(json.dumps(operations.workspace_set_name(environ, root, name)) + "\n")
        return OK
    except (IndexStoreError, ConfigError) as error:
        code = error.code if isinstance(error, IndexStoreError) else INVALID_INPUT
        out.write(json.dumps({"error": {"code": code, "message": str(error)}}) + "\n")
        return INDEX


def main(argv: Sequence[str] | None = None, environ: Mapping[str, str] | None = None, out: TextIO | None = None, err: TextIO | None = None) -> int:
    out, err = out or sys.stdout, err or sys.stderr
    parser = argparse.ArgumentParser(prog="vyasa", description="Local-first workspace intelligence.")
    commands = parser.add_subparsers(dest="command", required=True)
    scan_parser = commands.add_parser("scan", help="scan the configured workspace roots and update the index")
    scan_parser.add_argument("--workspace", help="scan only this configured workspace root")
    scan_parser.add_argument("--project", help="scan one indexed project")
    scan_parser.add_argument("--json", action="store_true", help="return structured project scan results")
    scan_parser.add_argument("--config", help="path to a configuration file (default: config.toml in the data directory)")
    workspace_parser = commands.add_parser("workspace", help="manage local workspace metadata")
    workspace_commands = workspace_parser.add_subparsers(dest="workspace_operation", required=True)
    add_parser = workspace_commands.add_parser("add")
    add_parser.add_argument("--root", required=True)
    remove_parser = workspace_commands.add_parser("remove", help="stop tracking a workspace root (the folder and its data are kept)")
    remove_parser.add_argument("--root", required=True)
    profile_parser = workspace_commands.add_parser("set-profile", help="set what a workspace is for, what to look at and why, and its agents")
    profile_parser.add_argument("--root", required=True)
    profile_parser.add_argument("--focus", default="")
    profile_parser.add_argument("--look-for", default="", dest="look_for")
    profile_parser.add_argument("--agent", action="append", default=[])
    days_parser = workspace_commands.add_parser("set-activity-days", help="set the activity window of a workspace, in days")
    days_parser.add_argument("--root", required=True)
    days_parser.add_argument("--days", required=True, type=int)
    set_name_parser = workspace_commands.add_parser("set-name")
    set_name_parser.add_argument("--root", required=True)
    set_name_parser.add_argument("--name", required=True)
    conform_parser = commands.add_parser("conform", help="check a repository against the conformance rules of its frameworks")
    conform_parser.add_argument("path")
    conform_parser.add_argument("--framework", action="append", required=True, help="framework folder holding conformance/rules.json")
    principles_parser = commands.add_parser("principles", help="audit a repository against the guideline versions that bind it")
    principles_parser.add_argument("path")
    principles_parser.add_argument("--aspect", default="", help="one aspect; without it, all")
    submit_parser = commands.add_parser("guideline-submit", help="publish a new guideline version from JSON on standard input")
    submit_parser.add_argument("project_id")
    submit_parser.add_argument("aspect")
    show_parser = commands.add_parser("guideline-show", help="the latest version of a guideline, as JSON")
    show_parser.add_argument("project_id")
    show_parser.add_argument("aspect")
    graph_parser = commands.add_parser("graph", help="the import graph of a repository: cycles, central files and what a change can affect")
    graph_parser.add_argument("path")
    graph_parser.add_argument("--impact", action="append", default=[], help="a source file (relative to the repository) whose dependents to list")
    team_parser = commands.add_parser("team", help="the stacks and team proposed for a repository, and your corrections")
    team_parser.add_argument("path", nargs="?", help="the repository; without it, list the teams there are")
    team_parser.add_argument("--add", action="append", default=[], help="add a stack (kept)")
    team_parser.add_argument("--remove", action="append", default=[], help="remove a stack (kept)")
    rule_command.add_parser(commands)
    rule_command.add_skill_parser(commands)
    workforce_command.add_parser(commands)
    project_parser = commands.add_parser("project")
    project_ops = project_parser.add_subparsers(dest="project_operation", required=True)
    activity_parser = project_ops.add_parser("set-activity")
    activity_parser.add_argument("--project", required=True)
    activity_parser.add_argument("--activity", required=True)
    usage_parser = commands.add_parser("usage", help="agent token usage from local logs")
    usage_ops = usage_parser.add_subparsers(dest="usage_operation", required=True)
    usage_ops.add_parser("refresh", help="read the agent logs into the index")
    usage_ops.add_parser("summary", help="totals, per-agent status and last refresh")
    usage_query = usage_ops.add_parser("query", help="group usage")
    usage_query.add_argument("--group-by", required=True)
    for flag in ("from", "to", "agent", "workspace", "cursor"):
        usage_query.add_argument("--" + flag)
    usage_query.add_argument("--limit", type=int, default=50)
    query_parser = commands.add_parser("query", help="query the existing index as JSON without scanning")
    query_operations = query_parser.add_subparsers(dest="operation", required=True)
    query_operations.add_parser("version", help="report the installed backend version")
    query_operations.add_parser("capabilities", help="report supported backend capabilities")
    query_operations.add_parser("status", help="report index status")
    query_operations.add_parser("workspaces", help="list configured workspace roots")
    query_operations.add_parser("technologies", help="list supported technology filters")
    search_parser = query_operations.add_parser("search", help="search indexed projects")
    search_parser.add_argument("--sort", default="name")
    search_parser.add_argument("--activity")
    search_parser.add_argument("--query")
    search_parser.add_argument("--technology")
    search_parser.add_argument("--workspace")
    search_parser.add_argument("--limit", type=int, default=20)
    search_parser.add_argument("--cursor")
    analysis_parser = query_operations.add_parser("analysis", help="one fact row per project for workspace analysis")
    analysis_parser.add_argument("--workspace")
    analysis_parser.add_argument("--limit", type=int, default=200)
    analysis_parser.add_argument("--cursor")
    for name in ("project", "dependencies", "context", "report"):
        operation = query_operations.add_parser(name)
        operation.add_argument("project_id")
    commands.add_parser("version", help="print the backend version")
    serve_parser = commands.add_parser("serve", help="serve the backend protocol on standard input and output")
    serve_parser.add_argument("--persistent", action="store_true", help="keep one session open for many requests (the desktop application)")
    context_parser = commands.add_parser(
        "profile-context", help="print what Vyasa observes about one repository, for a coding agent writing its profile"
    )
    context_parser.add_argument("path", nargs="?", default=".", help="the repository root (default: the current directory)")
    arguments = list(sys.argv[1:] if argv is None else argv)
    project_request = bool(arguments and arguments[0] == "scan") and any(arg == "--project" or arg.startswith("--project=") for arg in arguments)
    try:
        if project_request:
            with contextlib.redirect_stderr(io.StringIO()):
                args = parser.parse_args(arguments)
        else:
            args = parser.parse_args(arguments)
    except SystemExit as exit_:
        if exit_.code and project_request:
            out.write(json.dumps({"error": {"code": "INVALID_INPUT", "message": "Invalid project scan arguments."}}) + "\n")
        return USAGE if exit_.code else OK
    if args.command == "version":
        out.write(__version__ + chr(10))
        return OK
    if args.command == "serve":
        from vyasa.adapters.runtime.app import create_app  # the framework loads only when serving

        return create_app(os.environ if environ is None else environ).run(persistent=args.persistent)
    if args.command == "scan" and args.json and args.project is None:
        out.write(json.dumps({"error": {"code": "INVALID_INPUT", "message": "Invalid project scan arguments."}}) + "\n")
        return USAGE
    if args.command == "scan" and args.project is not None:
        if not args.json or args.workspace is not None:
            out.write(json.dumps({"error": {"code": "INVALID_INPUT", "message": "Invalid project scan arguments."}}) + "\n")
            return USAGE
        return project_scan_command(args.project, args.config, os.environ if environ is None else environ, out)
    if args.command == "project":
        try:
            out.write(json.dumps(operations.set_activity(os.environ if environ is None else environ, args.project, args.activity)) + "\n")
            return OK
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error)}}) + "\n")
            return INDEX
    if args.command == "usage":
        env = os.environ if environ is None else environ
        try:
            if args.usage_operation == "refresh":
                result = operations.usage_refresh(env)
            elif args.usage_operation == "summary":
                result = operations.usage_summary(env)
            else:
                result = operations.usage_query(env, group_by=args.group_by, limit=args.limit, cursor=args.cursor,
                                                workspace=args.workspace, **{"from": args.__dict__["from"], "to": args.to, "agent": args.agent})
            out.write(json.dumps(result) + chr(10))
            return OK
        except (IndexStoreError, ConfigError) as error:
            code = error.code if isinstance(error, IndexStoreError) else INVALID_INPUT
            out.write(json.dumps({"error": {"code": code, "message": str(error).split(": ", 1)[-1]}}) + chr(10))
            return INDEX
    if args.command == "workspace":
        if args.workspace_operation == "add":
            try:
                out.write(json.dumps(operations.workspace_add(os.environ if environ is None else environ, args.root)) + "\n")
                return OK
            except (IndexStoreError, ConfigError) as error:
                out.write(json.dumps({"error": {"code": INVALID_INPUT, "message": str(error)}}) + "\n")
                return INDEX
        if args.workspace_operation == "remove":
            try:
                out.write(json.dumps(operations.workspace_remove(os.environ if environ is None else environ, args.root)) + "\n")
                return OK
            except (IndexStoreError, ConfigError) as error:
                out.write(json.dumps({"error": {"code": INVALID_INPUT, "message": str(error)}}) + "\n")
                return INDEX
        if args.workspace_operation == "set-profile":
            try:
                out.write(json.dumps(operations.workspace_set_profile(os.environ if environ is None else environ, args.root, args.focus, args.look_for, args.agent)) + chr(10))
                return OK
            except (IndexStoreError, ConfigError) as error:
                out.write(json.dumps({"error": {"code": error.code if isinstance(error, IndexStoreError) else INVALID_INPUT, "message": str(error).split(": ", 1)[-1]}}) + chr(10))
                return INDEX
        if args.workspace_operation == "set-activity-days":
            try:
                out.write(json.dumps(operations.workspace_set_activity_days(os.environ if environ is None else environ, args.root, args.days)) + chr(10))
                return OK
            except (IndexStoreError, ConfigError) as error:
                out.write(json.dumps({"error": {"code": error.code if isinstance(error, IndexStoreError) else INVALID_INPUT, "message": str(error).split(": ", 1)[-1]}}) + chr(10))
                return INDEX
        return name_workspace(args.root, args.name, os.environ if environ is None else environ, out)
    if args.command == "conform":
        try:
            report = conformance.check(args.path, args.framework)
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
        out.write(json.dumps(report) + "\n")
        return PARTIAL if report["findings"] or report["skipped"] or report["truncated"] else OK
    if args.command == "principles":
        try:
            report = principles.audit_path(os.environ if environ is None else environ, args.path, args.aspect)
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
        out.write(json.dumps(report) + "\n")
        failed = any(p["status"] == "fail" for r in report["results"] for p in r["principles"])
        return PARTIAL if failed or report["skipped"] or report["truncated"] else OK
    if args.command == "guideline-submit":
        try:
            principles.submit(os.environ if environ is None else environ, args.project_id, args.aspect, json.loads(sys.stdin.read()))
        except (IndexStoreError, ValueError) as error:
            code = error.code if isinstance(error, IndexStoreError) else INVALID_INPUT
            out.write(json.dumps({"error": {"code": code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
        out.write(json.dumps({"saved": True}) + "\n")
        return OK
    if args.command == "guideline-show":
        try:
            report = principles.get(os.environ if environ is None else environ, args.project_id, args.aspect)
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
        out.write(json.dumps(report) + "\n")
        return OK
    if args.command == "graph":
        try:
            report = codegraph.report(args.path, args.impact)
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
        out.write(json.dumps(report) + "\n")
        return OK
    if args.command == "team":
        env = os.environ if environ is None else environ
        try:
            report = team.propose(args.path, args.add, args.remove, env) if args.path else team.available(env)
        except IndexStoreError as error:
            out.write(json.dumps({"error": {"code": error.code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
            return INDEX
        out.write(json.dumps(report) + "\n")
        return OK
    if args.command == "skill":
        return rule_command.run_skill(args, environ, out)
    if args.command == "rule":
        return rule_command.run(args, environ, out)
    if args.command == "workforce":
        return workforce_command.run(args, environ, out)
    if args.command == "profile-context":
        return profile_context_command(args.path, out, err)
    if args.command == "query":
        return indexed_query(args, os.environ if environ is None else environ, out)
    return scan(args.config, os.environ if environ is None else environ, out, err, args.workspace)


def run() -> None:
    raise SystemExit(main())
