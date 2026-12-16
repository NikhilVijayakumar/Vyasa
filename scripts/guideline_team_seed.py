"""The guideline team (steward and leads) and the two guideline workflows, in the Vyasa studio (app `vyasa`). Edit them afterwards in Samanvaya.

Needs the sibling Chakra repository. Set CHAKRA_HOME to the data folder. Safe to run again.

  CHAKRA_HOME=<data> <chakra python> scripts/guideline_team_seed.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "Chakra" / "backend" / "src"))

from chakra_backend import studio, workflows, writes  # noqa: E402
from chakra_backend.cli import default_context  # noqa: E402

APP, DIVISION, STEWARD = "vyasa", "Vyasa Engineering", "Guidelines Steward"
DUTY = ("Keep the guidelines current as frameworks, dependencies, security advisories and build tools change. Publish new guideline versions; "
        "never move an app to one: that needs a director.")

CHANGES = ('Name only what differs, as JSON: {"guidelines": [{"scope": "...", "aspect": "...", "add": [{"text": "...", "check": "code|graph|judgement"}], '
           '"replace": [{"number": 1, "text": "...", "check": "..."}], "remove": [2]}]}.')
# the leads the studio did not have yet
NEW_LEADS = {"Python Lead": "Own the Python guidelines.", "TypeScript Lead": "Own the TypeScript guidelines."}
# step key -> (lead, what they own)
LEADS = {
    "architect": ("Software Architect", "the common architecture, folder structure, library use, API and command line guidelines"),
    "design": ("Design Lead", "the common design, theme, spacing, component and localization guidelines"),
    "security": ("Security Lead", "the security and build guidelines of every scope; name urgent risks first"),
    "release": ("Release Engineer", "the build guidelines for Windows, Linux and macOS"),
    "dependencies": ("Dependency Analyst", "outdated or vulnerable dependencies the guidelines must answer"),
    "python": ("Python Lead", "the python guidelines"),
    "typescript": ("TypeScript Lead", "the typescript guidelines"),
    "adhara": ("AdharaSutra Lead", "the adhara-sutra guidelines"),
    "amsha": ("Amsha Lead", "the amsha guidelines"),
    "astra": ("Astra Lead", "the astra guidelines"),
    "prati": ("Prati Lead", "the prati guidelines"),
}
# (key, role, title, objective, depends on)
REVIEW = [
    ("watch", STEWARD, "Guidelines: what changed", "List what changed since the last review: framework releases, dependencies, security advisories, build tools. "
     "Say what you could not check.", []),
    *((key, role, f"Guidelines: {role}", f"Review only {owns}. Say what to change and why, or that nothing needs to change.", ["watch"]) for key, (role, owns) in LEADS.items()),
    ("publish", STEWARD, "Guidelines: publish new versions", "Resolve conflicts between the leads and decide the changes. " + CHANGES
     + ' Answer with the JSON only; use an empty list when nothing changes.', list(LEADS)),
    ("report", STEWARD, "Guidelines: report", "Summarize what changes, the urgent risks, and what product owners should consider adopting.", ["publish"]),
]

# The titles of the draft and the decision are what Dhi looks for: a shared one goes to Operations, the CEO and a director.
ADOPTION = [
    ("draft", "General Product Owner", "Proposal: draft", "Propose moving this app to newer guideline versions: what changes, the risk of moving and of staying, and when. "
     "End with one line per guideline, exactly `adopt <scope>/<aspect>@<version>`.", []),
    ("security", "Security Lead", "Adoption: security risk", "Judge the security risk of staying and of moving.", ["draft"]),
    ("technical", "Software Architect", "Adoption: effort and breakage", "Say what breaks, what it takes and how to roll back.", ["draft"]),
    ("decision", "General Product Owner", "Proposal: pass to Operations or drop", "The first word of your answer is SHARE (ask to adopt) or DROP (stay for now). Then say why.",
     ["security", "technical"]),
]
WORKFLOWS = [("Guideline review", REVIEW, "Monthly, or when asked: find what changed and publish new guideline versions.", "generate"),
             ("Guideline adoption", ADOPTION, "The product owner decides whether to move an app; a director approves it in Dhi.", "generate")]


def _hire(ctx, div: dict, role: dict) -> str:
    people = studio._rows(ctx, "virtual_employees")
    content = ctx.registry.get("virtual_employees")
    boss = next((e["id"] for e in people if e["app"] == APP and e["division_id"] == div["id"] and e["level"] == "owner" and e["section"] == "Engineering"), "")
    who = studio._pick_names(ctx, 1, f"vyasa {role['name']}")[0]
    person = studio._person(content, writes.next_id(ctx.db, content), who, div, role, studio._get(ctx, "genre_packs", div["genre_pack_id"], "genre pack"), boss)
    studio._store_no_commit(ctx, content, person)
    ctx.db.commit()
    return person["id"]


def seed(ctx) -> dict:
    div = next(d for d in studio._rows(ctx, "divisions") if d["app"] == APP and d["name"] == DIVISION)
    roles = {r["name"]: r for r in studio._rows(ctx, "role_templates") if r["app"] == APP and r["status"] == "active"}
    added = {"role_templates": [], "virtual_employees": [], "task_templates": [], "workflows": []}
    if STEWARD not in roles:
        roles[STEWARD] = studio._simple_add("role_templates")(ctx, {"name": STEWARD, "app": APP, "section": "Engineering", "department": "Guidelines", "level": "lead",
                                                                   "reportsToLevel": "", "responsibility": DUTY, "goalTemplate": DUTY, "source": "vyasa"})["role_template"]
        added["role_templates"].append(roles[STEWARD]["id"])
    if not any(e["role_template_id"] == roles[STEWARD]["id"] and e["app"] == APP and e["status"] == "active" for e in studio._rows(ctx, "virtual_employees")):
        added["virtual_employees"].append(_hire(ctx, div, roles[STEWARD]))
    for name, duty in NEW_LEADS.items():
        if name not in roles:
            roles[name] = studio._simple_add("role_templates")(ctx, {"name": name, "app": APP, "section": "Engineering", "department": "Guidelines", "level": "lead",
                                                                     "reportsToLevel": "", "responsibility": duty, "goalTemplate": duty, "source": "vyasa"})["role_template"]
            added["role_templates"].append(roles[name]["id"])
        if not any(e["role_template_id"] == roles[name]["id"] and e["app"] == APP and e["status"] == "active" for e in studio._rows(ctx, "virtual_employees")):
            added["virtual_employees"].append(_hire(ctx, div, roles[name]))
    # the first, smaller review workflow is replaced; a workflow you edited keeps its steps
    for old in [w for w in studio._rows(ctx, "workflows") if w["app"] == APP and w["name"] == "Guideline review" and len(json.loads(w["steps"])) == 6]:
        for step in json.loads(old["steps"]):
            ctx.db.execute("UPDATE c_task_templates SET is_deleted=1, is_dirty=0 WHERE id=?", (step["taskTemplateId"],))
        ctx.db.execute("UPDATE c_workflows SET is_deleted=1, is_dirty=0 WHERE id=?", (old["id"],))
        ctx.db.commit()
    have = {w["name"] for w in studio._rows(ctx, "workflows") if w["app"] == APP}
    for name, steps, about, kind in WORKFLOWS:
        if name in have:
            continue
        built = []
        for key, role, title, objective, after in steps:
            tid = studio._simple_add("task_templates")(ctx, {"roleTemplateId": roles[role]["id"], "title": title, "objective": objective, "source": "vyasa",
                                                             "inputSpec": "The app or the change, and the earlier answers.", "outputSchema": "Plain text.",
                                                             "acceptance": "Every claim names its evidence; unknown is said to be unknown."})["task_template"]["id"]
            added["task_templates"].append(tid)
            built.append({"key": key, "taskTemplateId": tid, "dependsOn": after})
        added["workflows"].append(workflows.workflow_add(ctx, {"name": name, "app": APP, "section": "Engineering", "steps": built, "kind": kind,
                                                               "inputSpec": "What prompted it.", "description": about})["workflow"]["id"])
    for table, ids in added.items():  # Vyasa's studio is AI only: nothing goes to the sheet
        for i in ids:
            ctx.db.execute(f"UPDATE c_{table} SET is_dirty=0 WHERE id=?", (i,))
    ctx.db.commit()
    return {k: len(v) for k, v in added.items()}


if __name__ == "__main__":
    print(seed(studio.studio_ctx(default_context())))
