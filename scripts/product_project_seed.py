"""One Yojana project in Riddhi for every product, linked to its repository; and the task-list format of the two splitting steps.

Needs the sibling Chakra repository. Set CHAKRA_HOME to the data folder, and VYASA_HOME to Vyasa's data folder. Safe to run again.

  CHAKRA_HOME=<data> VYASA_HOME=<data>/vyasa <chakra python> scripts/product_project_seed.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(HERE / "CLI" / "src"), str(HERE.parent / "Chakra" / "backend" / "src")]

from chakra_backend import studio, studioprojects  # noqa: E402
from chakra_backend.cli import default_context  # noqa: E402
from vyasa.application import delivery, products  # noqa: E402

APP = "vyasa"
FORMAT = (' Answer with JSON only: {"tasks": [{"title": "...", "objective": "what done means", "size": "S|M|L", "after": [numbers of the tasks in this list it waits for, from 1]}]}.')
SPLITS = (": Split the story into tasks", ": QA tasks for the story")


def seed(ctx, environ) -> dict:
    div = next(d for d in studio._rows(ctx, "divisions") if d["app"] == APP and d["name"] == "Vyasa Engineering")
    projects = {p["name"].strip().lower(): p["id"] for p in studio._rows(ctx, "studio_projects") if p["division_id"] == div["id"]}
    made, linked, skipped = [], [], []
    for product in products.listing(environ)["products"]:
        repository, owner = product["repository"], product["owner"]
        if not repository:
            skipped.append(product["key"])
            continue
        pid = delivery._read(environ)["links"].get(repository["id"]) or projects.get(repository["name"].strip().lower())
        if not pid:
            pid = studioprojects.project_create(ctx, {"name": repository["name"], "divisionId": div["id"], "productOwnerId": owner["id"] if owner else None})["projectId"]
            made.append(pid)
        if delivery._read(environ)["links"].get(repository["id"]) != pid:
            delivery.link(environ, repository["id"], pid)
            linked.append(pid)
    updated = []
    for task in studio._rows(ctx, "task_templates"):
        if task["title"].endswith(SPLITS) and '"tasks"' not in task["objective"]:
            studio._simple_update("task_templates")(ctx, {"id": task["id"], "objective": task["objective"] + FORMAT})
            updated.append(task["id"])
    for i in made:  # Vyasa's studio is AI only: nothing goes to the sheet
        ctx.db.execute("UPDATE c_studio_projects SET is_dirty=0 WHERE id=?", (i,))
        ctx.db.execute("UPDATE c_studio_project_members SET is_dirty=0 WHERE project_id=?", (i,))
    for i in updated:
        ctx.db.execute("UPDATE c_task_templates SET is_dirty=0 WHERE id=?", (i,))
    ctx.db.commit()
    return {"projects_made": len(made), "linked": len(linked), "no_repository": skipped, "formats": len(updated)}


if __name__ == "__main__":
    print(seed(studio.studio_ctx(default_context()), os.environ))
