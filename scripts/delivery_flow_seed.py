"""The delivery workflows in the order agreed: stories, design, the lead splits into tasks, senior developer, lead review, QA lead plans QA,
QA verifies, both leads sign off, audit. In the Vyasa studio (app `vyasa`); edit in Samanvaya.

Needs the sibling Chakra repository. Set CHAKRA_HOME to the data folder. Safe to run again: a workflow already reshaped is left alone.

  CHAKRA_HOME=<data> <chakra python> scripts/delivery_flow_seed.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "Chakra" / "backend" / "src"))

from chakra_backend import studio, workflows  # noqa: E402
from chakra_backend.cli import default_context  # noqa: E402

APP = "vyasa"
LEADS = {"Static web (React)": "Desktop Lead", "Desktop app (Electron)": "Desktop Lead", "Python CLI": "Python CLI Lead", "Agent backend (Amsha)": "Agent Lead"}
# step -> (role, "{lead}" is the stack's lead; title; what to do; stage)
NEW = {
    "stories": ("Project Manager / Scrum Master", "Epic and stories", "Turn the requirement into an epic and its stories, each with acceptance criteria, and hand each story to the lead.", "Plan"),
    "split": ("{lead}", "Split the story into tasks", "Split each story into tasks, size each, and give it to a senior developer. Name dependencies.", "Plan"),
    "devreview": ("{lead}", "Lead review of the work", "Review the work against the tasks and the guidelines; send back what does not meet them.", "Verify"),
    "qaplan": ("QA Lead", "QA tasks for the story", "From the story, not from the code, list the QA tasks and who verifies each. They may differ from the development tasks.", "Plan"),
    "leadsignoff": ("{lead}", "Development lead sign off", "Sign off only if every task is done and every finding closed; say what is open.", "Sign off"),
    "qasignoff": ("QA Lead", "QA lead sign off", "Sign off only if every QA task passed; say what was not checked.", "Sign off"),
}


def seed(ctx) -> dict:
    roles = {r["name"]: r["id"] for r in studio._rows(ctx, "role_templates") if r["app"] == APP and r["status"] == "active"}
    stages = {s["name"]: s["id"] for s in studio._rows(ctx, "stages") if s["app"] == APP}
    added, changed = [], []
    for flow in [w for w in studio._rows(ctx, "workflows") if w["app"] == APP and w["name"] in LEADS]:
        steps = json.loads(flow["steps"])
        keys = {s["key"] for s in steps}
        if "split" in keys or not {"build", "qa", "audit", "requirement"} <= keys:
            continue
        made = {}
        for key, (role, title, objective, stage) in NEW.items():
            role = LEADS[flow["name"]] if role == "{lead}" else role
            tid = studio._simple_add("task_templates")(ctx, {"roleTemplateId": roles[role], "title": f"{flow['name']}: {title}", "objective": objective, "source": "vyasa",
                                                             "inputSpec": "The story and the earlier answers.", "outputSchema": "The result with evidence.",
                                                             "acceptance": "Every claim names its evidence; what was not done is said so."})["task_template"]["id"]
            added.append(tid)
            made[key] = {"key": key, "taskTemplateId": tid, "stage": stages[stage], "dependsOn": []}
        by = {s["key"]: dict(s) for s in steps}
        # everything before the build is design; the build waits for the split instead
        design = [s["key"] for s in steps if s["key"] not in ("requirement", "build", "conform", "qa", "audit")]
        by.update(made)
        by["stories"]["dependsOn"] = ["requirement"]
        for key in design:
            by[key]["dependsOn"] = [("stories" if d == "requirement" else d) for d in by[key]["dependsOn"]] or ["stories"]
        leaves = [k for k in design if not any(k in by[other]["dependsOn"] for other in design)] or ["stories"]
        by["split"]["dependsOn"] = leaves
        by["build"]["dependsOn"] = ["split"]
        by["qaplan"]["dependsOn"] = ["split"]
        by["devreview"]["dependsOn"] = ["build", *(["conform"] if "conform" in by else [])]
        by["qa"]["dependsOn"] = ["devreview", "qaplan"]
        by["leadsignoff"]["dependsOn"] = ["qa"]
        by["qasignoff"]["dependsOn"] = ["qa"]
        by["audit"]["dependsOn"] = ["leadsignoff", "qasignoff"]
        order = ["requirement", "stories", *design, "split", "build", *(["conform"] if "conform" in by else []), "devreview", "qaplan", "qa", "leadsignoff", "qasignoff", "audit"]
        workflows.workflow_update(ctx, {"workflowId": flow["id"], "steps": [by[k] for k in order]})
        changed.append(flow["id"])
    for table, ids in (("task_templates", added), ("workflows", changed)):  # Vyasa's studio is AI only: nothing goes to the sheet
        for i in ids:
            ctx.db.execute(f"UPDATE c_{table} SET is_dirty=0 WHERE id=?", (i,))
    ctx.db.commit()
    return {"task_templates": len(added), "workflows": len(changed)}


if __name__ == "__main__":
    print(seed(studio.studio_ctx(default_context())))
