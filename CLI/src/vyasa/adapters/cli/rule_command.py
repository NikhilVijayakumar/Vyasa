"""`vyasa rule ...`: workspace rules from the command line. Agents use `task` and `submit`; people and the desktop use the rest."""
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
    rule = commands.add_parser("rule", help="workspace rules judged by coding agents")
    ops = rule.add_subparsers(dest="rule_operation", required=True)

    def make(name: str, help_text: str, *flags: str, multi: tuple[str, ...] = ()):
        parser = ops.add_parser(name, help=help_text)
        for flag in flags:
            parser.add_argument("--" + flag, required=True)
        for flag in multi:
            parser.add_argument("--" + flag, action="append")
        return parser

    make("list", "list the rules of a workspace", "root")
    make("get", "show one rule", "root", "id")
    make("save", "save a rule from a JSON file, or from standard input with --file - (it becomes a draft)", "root", "file")
    make("delete", "delete a rule", "root", "id")
    make("approve", "approve the exact version of a rule", "root", "id", "hash")
    make("author", "start an agent run that drafts a rule", "root", "description").add_argument("--agent")
    make("plan", "plan evaluation runs and show what they cover", "root", "agent", multi=("rule", "project"))
    make("start", "start a planned run", "plan")
    make("next", "the run to hand to the agent now", "root")
    make("cancel", "cancel queued and running runs", "root")
    make("runs", "list runs", "root")
    make("results", "rule results per repository", "root").add_argument("--rule")
    ops.add_parser("task", help="print the task of a running run (for the agent)").add_argument("run")
    submit = ops.add_parser("submit", help="hand a run's answer back as JSON (stdin or --file)")
    submit.add_argument("run")
    submit.add_argument("--file")


def add_skill_parser(commands) -> None:
    skill = commands.add_parser("skill", help="reusable skills (instructions and files) that rule tasks can use")
    ops = skill.add_subparsers(dest="skill_operation", required=True)
    for name, help_text, flags in (("list", "list the skills of a workspace", ("root",)), ("get", "show one skill with its files", ("root", "id")),
                                   ("save", "save a skill from JSON in a file or, with --file -, on standard input", ("root", "file")), ("delete", "delete a skill no rule uses", ("root", "id"))):
        parser = ops.add_parser(name, help=help_text)
        for flag in flags:
            parser.add_argument("--" + flag, required=True)


def run_skill(args, environ: Mapping[str, str] | None, out: TextIO, stdin: TextIO | None = None) -> int:
    from vyasa.adapters.cli.main import INDEX, OK
    env = os.environ if environ is None else environ
    op = args.skill_operation
    try:
        result = {
            "list": lambda: operations.skill_list(env, args.root),
            "get": lambda: operations.skill_get(env, args.root, args.id),
            "save": lambda: operations.skill_save(env, args.root, _json(args.file, stdin or sys.stdin)),
            "delete": lambda: operations.skill_delete(env, args.root, args.id),
        }[op]()
        out.write(json.dumps(result) + "\n")
        return OK
    except (IndexStoreError, ConfigError) as error:
        code = error.code if isinstance(error, IndexStoreError) else INVALID_INPUT
        out.write(json.dumps({"error": {"code": code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
        return INDEX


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


def run(args, environ: Mapping[str, str] | None, out: TextIO, stdin: TextIO | None = None) -> int:
    from vyasa.adapters.cli.main import INDEX, OK
    env = os.environ if environ is None else environ
    op = args.rule_operation
    try:
        if op == "task":
            out.write(operations.rule_task(env, args.run))
            return OK
        result = {
            "list": lambda: operations.rule_list(env, args.root),
            "get": lambda: operations.rule_get(env, args.root, args.id),
            "save": lambda: operations.rule_save(env, args.root, _json(args.file, stdin or sys.stdin)),
            "delete": lambda: operations.rule_delete(env, args.root, args.id),
            "approve": lambda: operations.rule_approve(env, args.root, args.id, args.hash),
            "author": lambda: operations.rule_author_start(env, args.root, args.description, args.agent),
            "plan": lambda: operations.rule_run_plan(env, args.root, args.rule, args.project, args.agent),
            "start": lambda: operations.rule_run_start(env, args.plan),
            "next": lambda: operations.rule_run_next(env, args.root),
            "cancel": lambda: operations.rule_run_cancel(env, args.root),
            "runs": lambda: operations.rule_run_list(env, args.root),
            "results": lambda: operations.rule_results(env, args.root, args.rule),
            "submit": lambda: operations.rule_submit(env, args.run, _json(args.file, stdin or sys.stdin)),
        }[op]()
        out.write(json.dumps(result) + "\n")
        return OK
    except (IndexStoreError, ConfigError) as error:
        code = error.code if isinstance(error, IndexStoreError) else INVALID_INPUT
        out.write(json.dumps({"error": {"code": code, "message": str(error).split(": ", 1)[-1]}}) + "\n")
        return INDEX
