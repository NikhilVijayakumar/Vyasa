"""Versioned Chakra exchange bundle (``chakra-bundle/1``): validation and Vyasa <-> Chakra mapping."""
from __future__ import annotations

from vyasa.domain.index import INVALID_INPUT, IndexStoreError

BUNDLE_SCHEMA = "chakra-bundle/1"
MAX_BUNDLE_ITEMS = 500


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def validate_bundle(bundle: object) -> dict:
    """Validate incoming ``chakra-bundle/1`` payload as untrusted data."""
    if not isinstance(bundle, dict):
        raise _bad("the bundle must be an object")
    if bundle.get("schema_version") != BUNDLE_SCHEMA:
        raise _bad(f"schema_version must be {BUNDLE_SCHEMA}")
    scope = bundle.get("scope")
    if not isinstance(scope, dict):
        raise _bad("bundle.scope must be an object")
    for key in ("divisions", "role_templates", "task_templates", "workflows", "virtual_employees", "skills"):
        val = bundle.get(key, [])
        if not isinstance(val, list) or len(val) > MAX_BUNDLE_ITEMS:
            raise _bad(f"bundle.{key} must be a list of at most {MAX_BUNDLE_ITEMS} items")
    return {
        "schema_version": BUNDLE_SCHEMA,
        "scope": scope,
        "divisions": bundle.get("divisions", []),
        "stages": bundle.get("stages", []),
        "role_templates": bundle.get("role_templates", []),
        "task_templates": bundle.get("task_templates", []),
        "workflows": bundle.get("workflows", []),
        "virtual_employees": bundle.get("virtual_employees", []),
        "skills": bundle.get("skills", []),
    }


def run_to_worklog(run: dict) -> dict:
    """Map a Vyasa submitted run to Chakra ``WorkLog`` / ``TimeLog`` fields."""
    elapsed_ms = run.get("elapsed_ms")
    duration_s = round(elapsed_ms / 1000.0, 3) if elapsed_ms is not None else None
    hours = round(elapsed_ms / 3_600_000.0, 4) if elapsed_ms is not None else None
    return {
        "run_id": run["run_id"],
        "task_id": run["task_id"],
        "project_id": run["project_id"],
        "employee_id": run["employee_id"],
        "runtime": run["harness"],
        "model": run.get("model"),
        "attempt": run.get("attempt", 1),
        "outcome": run.get("outcome"),
        "duration_s": duration_s,
        "hours": hours,
        "tokens": run.get("tokens"),
        "tokens_in": run.get("tokens_in"),
        "tokens_out": run.get("tokens_out"),
        "started_at": run["started_at"],
        "submitted_at": run.get("submitted_at"),
        "evidence": run.get("evidence", []),
        "output_sha256": run.get("output_sha256"),
    }
