"""Named stages for Vyasa's workflows, and audit-only workflows per area, in the Vyasa studio (app `vyasa`). Edit them in Samanvaya.

Needs the sibling Chakra repository. Set CHAKRA_HOME to the data folder. Safe to run again: a step that has a stage keeps it.

  CHAKRA_HOME=<data> <chakra python> scripts/stage_audit_seed.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "Chakra" / "backend" / "src"))

from chakra_backend import policy, studio, workflows  # noqa: E402
from chakra_backend.cli import default_context  # noqa: E402

APP, SECTION = "vyasa", "Engineering"
STAGES = [  # name, what it is for, what leaves it
    ("Understand", "Collect the facts and say what is asked.", "Evidence, requirement or what changed."),
    ("Assess", "Each specialist judges their own area.", "Findings with evidence."),
    ("Design", "Decide how it should be, before building.", "Specification, design and test plan."),
    ("Review", "Specialists challenge the design.", "Review findings and what was changed."),
    ("Plan", "Order the work and settle conflicts.", "An agreed plan."),
    ("Build", "Make the change.", "Code on a branch with its tests."),
    ("Verify", "Check what was built against what was agreed.", "Check results."),
    ("Document", "Make it readable for people and AI.", "Updated documentation."),
    ("Sign off", "Independent audit, decision or publication.", "Verdict and report."),
]
BY_KEY = {
    "Understand": "evidence requirement spec impact watch draft assess",
    "Assess": "deps structure graph a11y theme cost adhara amsha astra prati business technical architect release dependencies python typescript",
    "Design": "design arch testplan prototype feasibility",
    "Plan": "plan",
    "Build": "build fixpy fixts",
    "Verify": "conform compat qa verify run",
    "Document": "docs readable docreview",
    "Sign off": "audit report decision publish review",
}
# where a key means something else in one kind of workflow: (workflow name pattern, keys, stage)
OVERRIDES = [
    (r"delivery|\(|Python CLI", "security perf ux", "Review"),
    (r"delivery", "cli agents ui", "Build"),
    (r"Security audit|Performance", "cli agents ui", "Assess"),
    (r"Guideline|Feature proposal|Guideline adoption", "design security technical architect", "Assess"),
    (r"Prototype", "build", "Build"),
    (r"Prototype", "review", "Review"),
    (r"^Guideline adoption|^Feature proposal", "decision", "Sign off"),
]
# audit only: (name, the workflow whose evidence and specialist steps it reuses, those step keys, who reports)
AUDITS = [
    ("Architecture audit", "Assessment: Architecture", r"evidence|assess\d+", "Software Architect"),
    ("Design audit", "Assessment: Design", r"evidence|assess\d+", "Design Lead"),
    ("Maintenance audit", "Assessment: Maintenance", r"evidence|assess\d+", "Maintenance Lead"),
    ("Performance audit", "Performance improvement", r"evidence|cli|ui|cost", "Performance Lead"),
]


def stage_of(workflow: str, key: str) -> str:
    for pattern, keys, stage in OVERRIDES:
        if key in keys.split() and re.search(pattern, workflow):
            return stage
    if re.fullmatch(r"review\d+", key):
        return "Review"
    if re.fullmatch(r"assess\d+", key):
        return "Assess"
    return next((stage for stage, keys in BY_KEY.items() if key in keys.split()), "Build")


def seed(ctx) -> dict:
    added = {"stages": [], "task_templates": [], "workflows": []}
    changed: list[str] = []
    have = {s["name"]: s["id"] for s in studio._rows(ctx, "stages") if s["app"] == APP and s["section"] == SECTION}
    for position, (name, about, output) in enumerate(STAGES, 1):
        if name not in have:
            made = studio._simple_add("stages")(ctx, {"app": APP, "section": SECTION, "position": position, "name": name, "description": about, "output": output})["stage"]
            have[name] = made["id"]
            added["stages"].append(made["id"])
    # stages must not make this section plan a backlog first: repository work starts straight away
    policy.save(ctx, {"dataSource": "virtual", "kind": "planning", "name": SECTION.lower(), "id": f"planning:{SECTION.lower()}", "data": {"backlog": False}})

    flows = {w["name"]: w for w in studio._rows(ctx, "workflows") if w["app"] == APP}
    roles = {r["name"]: r["id"] for r in studio._rows(ctx, "role_templates") if r["app"] == APP and r["status"] == "active"}

    def report(role: str, title: str, objective: str) -> str:
        made = studio._simple_add("task_templates")(ctx, {"roleTemplateId": roles[role], "title": title, "objective": objective, "kind": "audit_report", "source": "vyasa",
                                                          "inputSpec": "The repository and the specialists' findings.", "outputSchema": "Findings by severity, each with evidence and a remedy.",
                                                          "acceptance": "Nothing is changed. Every finding names its evidence; what was not checked is said so."})["task_template"]["id"]
        added["task_templates"].append(made)
        return made

    for name, source, keys, lead in AUDITS:
        if name in flows or source not in flows:
            continue
        steps = [{"key": s["key"], "taskTemplateId": s["taskTemplateId"], "dependsOn": s["dependsOn"]} for s in json.loads(flows[source]["steps"]) if re.fullmatch(keys, s["key"])]
        kept = {s["key"] for s in steps}
        for step in steps:
            step["dependsOn"] = [d for d in step["dependsOn"] if d in kept]
        area = name.removesuffix(" audit").lower()
        steps.append({"key": "report", "taskTemplateId": report(lead, f"{name}: findings", f"Merge the {area} findings, most severe first. Change nothing."),
                      "dependsOn": sorted(kept - {"evidence"})})
        made = workflows.workflow_add(ctx, {"name": name, "app": APP, "section": SECTION, "kind": "audit", "steps": steps, "inputSpec": "What to look at and why.",
                                            "description": f"Find {area} problems and report them; nothing is changed."})["workflow"]
        flows[name] = made
        added["workflows"].append(made["id"])

    for flow in [w for w in studio._rows(ctx, "workflows") if w["app"] == APP and w["section"] == SECTION]:
        steps = json.loads(flow["steps"])
        missing = [s for s in steps if not s.get("stage")]
        if not missing:
            continue
        for step in missing:
            step["stage"] = have[stage_of(flow["name"], step["key"])]
        workflows.workflow_update(ctx, {"workflowId": flow["id"], "steps": steps})
        changed.append(flow["id"])

    for table, ids in [*added.items(), ("workflows", changed)]:  # Vyasa's studio is AI only: nothing goes to the sheet
        for i in ids:
            ctx.db.execute(f"UPDATE c_{table} SET is_dirty=0 WHERE id=?", (i,))
    ctx.db.commit()
    return {**{k: len(v) for k, v in added.items()}, "staged": len(changed)}


if __name__ == "__main__":
    print(seed(studio.studio_ctx(default_context())))
