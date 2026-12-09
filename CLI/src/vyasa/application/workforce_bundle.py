"""Chakra/Samanvaya/Yojana/Kaala versioned bundle export and import with quarantine isolation."""
from __future__ import annotations

import json
import sqlite3

from vyasa.application import skills as skill_store
from vyasa.application import workforce, workforce_briefs, workforce_employees, workforce_planning, workforce_sprints
from vyasa.application import workforce_files as files
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce_bundle import BUNDLE_SCHEMA, run_to_worklog, validate_bundle


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def export_bundle(environ, root: str, connection: sqlite3.Connection | None, scope_id: object) -> dict:
    sid = files.safe_id(scope_id)
    loaded = workforce._load_scope(environ, root, sid, connection)
    scope = loaded["scope"]
    employees, _ = workforce_employees._read_scope_employees(environ, root, sid)

    # Collect referenced skill IDs in deterministic order
    skill_ids: list[str] = []
    for rec in [*loaded["roles"], *loaded["tasks"], *employees.values()]:
        for sk in rec.get("skills", []):
            if sk not in skill_ids:
                skill_ids.append(sk)
    skills_out: list[dict] = []
    for sk in skill_ids:
        try:
            skills_out.append(skill_store.get_skill(environ, root, sk))
        except IndexStoreError:
            continue

    stages: list[dict] = []
    for team in loaded["teams"]:
        for st in team["stages"]:
            stages.append({"team_id": team["id"], **st})

    projects = workforce_planning.list_projects(connection, root, sid)
    sprints = workforce_sprints.list_sprints(connection, root, sid)
    tasks: list[dict] = []
    worklog: list[dict] = []
    for proj in projects:
        tasks.extend(workforce_planning.list_tasks(connection, root, proj["project_id"]))
        for r in workforce_briefs.list_runs(connection, root, project_id=proj["project_id"], limit=500):
            if r["state"] == "submitted":
                worklog.append(run_to_worklog(r))

    return {
        "schema_version": BUNDLE_SCHEMA,
        "scope": {k: scope[k] for k in ("id", "name", "objective", "technologies", "project_ids")},
        "divisions": loaded["teams"],
        "stages": stages,
        "role_templates": loaded["roles"],
        "task_templates": loaded["tasks"],
        "workflows": loaded["workflows"],
        "virtual_employees": list(employees.values()),
        "skills": skills_out,
        "projects": projects,
        "sprints": sprints,
        "tasks": tasks,
        "worklog": worklog,
    }


def _record_quarantine(quarantine: list[dict], kind: str, record_id: object, reason: str) -> None:
    quarantine.append({"kind": kind, "id": str(record_id or ""), "reason": reason})


def import_bundle(environ, root: str, connection: sqlite3.Connection, bundle: object) -> dict:
    clean = validate_bundle(bundle)
    quarantine: list[dict] = []
    counts = {"skills": 0, "divisions": 0, "role_templates": 0, "task_templates": 0, "workflows": 0, "virtual_employees": 0}

    # 1. Skills (additive: skip existing)
    existing_skills = set(skill_store.hashes(environ, root))
    for sk in clean["skills"]:
        if not isinstance(sk, dict):
            _record_quarantine(quarantine, "skill", "", "invalid_object")
            continue
        sk_id = sk.get("id")
        if sk_id in existing_skills:
            _record_quarantine(quarantine, "skill", sk_id, "already_exists")
            continue
        try:
            skill_store.save_skill(environ, root, {
                "id": sk_id,
                "title": sk.get("title", sk_id),
                "description": sk.get("description", sk.get("title", "")),
                "instructions": sk.get("instructions", ""),
                "files": sk.get("files", []),
            })
            counts["skills"] += 1
            existing_skills.add(sk_id)
        except IndexStoreError as error:
            _record_quarantine(quarantine, "skill", sk_id, str(error).split(": ", 1)[-1])

    # 2. Scope (create if missing; otherwise merge into existing scope)
    scope_in = dict(clean["scope"])
    scope_id = scope_in.get("id")
    if scope_id and files.scope_file(environ, root, str(scope_id)).is_file():
        target_scope_id = str(scope_id)
    else:
        scope_payload = {
            "slug": scope_in.get("slug") or scope_in.get("id") or "imported",
            "name": scope_in.get("name", "Imported Scope"),
            "objective": scope_in.get("objective", "Imported from Chakra bundle"),
            "technologies": scope_in.get("technologies", []),
            "project_ids": scope_in.get("project_ids", []),
        }
        target_scope_id = workforce.save_scope(environ, root, connection, scope_payload)["id"]

    # Helper for additive child import
    id_map: dict[str, str] = {}

    def _import_items(items: list, kind: str, count_key: str, saver, prep):
        for item in items:
            if not isinstance(item, dict):
                _record_quarantine(quarantine, kind, "", "invalid_object")
                continue
            orig_id = item.get("id")
            if orig_id and files.record_file(environ, root, target_scope_id, kind, str(orig_id)).is_file():
                _record_quarantine(quarantine, kind, orig_id, "already_exists")
                id_map[str(orig_id)] = str(orig_id)
                continue
            try:
                payload = prep(item)
                res = saver(payload)
                new_id = res["id"]
                if orig_id:
                    id_map[str(orig_id)] = new_id
                counts[count_key] += 1
            except IndexStoreError as error:
                _record_quarantine(quarantine, kind, orig_id, str(error).split(": ", 1)[-1])

    _import_items(
        clean["divisions"], "team", "divisions",
        lambda p: workforce.save_team(environ, root, connection, p),
        lambda t: {
            "scope_id": target_scope_id,
            "slug": t.get("slug") or t.get("id") or "team",
            "name": t.get("name"),
            "stages": t.get("stages", []),
        },
    )
    _import_items(
        clean["role_templates"], "role", "role_templates",
        lambda p: workforce.save_role(environ, root, connection, p),
        lambda r: {
            "scope_id": target_scope_id,
            "slug": r.get("slug") or r.get("id") or "role",
            "name": r.get("name"),
            "level": r.get("level", "senior"),
            "goal": r.get("goal", r.get("goal_template", "")),
            "responsibility": r.get("responsibility", ""),
            "reports_to_level": r.get("reports_to_level", "lead"),
            "skills": r.get("skills", []),
        },
    )
    _import_items(
        clean["task_templates"], "task", "task_templates",
        lambda p: workforce.save_task(environ, root, connection, p),
        lambda tk: {
            "scope_id": target_scope_id,
            "slug": tk.get("slug") or tk.get("id") or "task",
            "role_id": id_map.get(str(tk.get("role_id", "")), tk.get("role_id")),
            "objective": tk.get("objective"),
            "input": tk.get("input", ""),
            "output_schema": tk.get("output_schema", ""),
            "acceptance_criteria": tk.get("acceptance_criteria", []),
            "stage_ref": {
                "team_id": id_map.get(str((tk.get("stage_ref") or {}).get("team_id", "")), (tk.get("stage_ref") or {}).get("team_id")),
                "position": (tk.get("stage_ref") or {}).get("position"),
            },
            "kind": tk.get("kind", "work"),
            "skills": tk.get("skills", []),
            "retry_max": tk.get("retry_max", 0),
            "reviewer_role_id": id_map.get(str(tk.get("reviewer_role_id", "")), tk.get("reviewer_role_id")) if tk.get("reviewer_role_id") else None,
            "validation_rules": tk.get("validation_rules", []),
        },
    )
    _import_items(
        clean["workflows"], "workflow", "workflows",
        lambda p: workforce.save_workflow(environ, root, connection, p),
        lambda wf: {
            "scope_id": target_scope_id,
            "slug": wf.get("slug") or wf.get("id") or "workflow",
            "name": wf.get("name"),
            "kind": wf.get("kind", "delivery"),
            "steps": [
                {
                    "key": st.get("key"),
                    "task_id": id_map.get(str(st.get("task_id", "")), st.get("task_id")),
                    "depends_on": st.get("depends_on", []),
                }
                for st in wf.get("steps", [])
                if isinstance(st, dict)
            ],
        },
    )
    _import_items(
        clean["virtual_employees"], "employee", "virtual_employees",
        lambda p: workforce_employees.save_employee(environ, root, connection, p),
        lambda emp: {
            "scope_id": target_scope_id,
            "slug": emp.get("slug") or emp.get("id") or "employee",
            "team_id": id_map.get(str(emp.get("team_id", "")), emp.get("team_id")),
            "role_id": id_map.get(str(emp.get("role_id", "")), emp.get("role_id")),
            "name": emp.get("name"),
            "goal": emp.get("goal", ""),
            "backstory": emp.get("backstory", ""),
            "skills": emp.get("skills", []),
            "knowledge_paths": emp.get("knowledge_paths", []),
            "reports_to": id_map.get(str(emp.get("reports_to", "")), emp.get("reports_to")) if emp.get("reports_to") else None,
        },
    )

    return {"scope_id": target_scope_id, "imported": counts, "quarantine": quarantine}
