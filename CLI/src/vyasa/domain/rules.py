"""Workspace rules: the shape of a rule, the answer an agent hands back, and the limits on both. Pure functions, no I/O."""
from __future__ import annotations

import json
import re
import unicodedata

from vyasa.domain.index import INVALID_INPUT, IndexStoreError

RULE_NOT_APPROVED = "RULE_NOT_APPROVED"
RUN_CLOSED = "RUN_CLOSED"

SEVERITIES = ("action", "attention", "info")
VERDICTS = ("pass", "fail", "unknown")
ID_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_ID, MAX_TITLE, MAX_FILTER, MAX_TASK, MAX_SKILL, MAX_STEPS = 64, 120, 300, 2000, 100, 12
MAX_DESCRIPTION = 2000
MAX_FINDINGS, MAX_ANSWER_BYTES = 50, 64 * 1024
FINDING_CAPS = {"title": 200, "location": 300, "evidence": 1000, "recommendation": 1000}


def _bad(message: str) -> IndexStoreError:
    return IndexStoreError(INVALID_INPUT, message)


def sanitize_text(value: str) -> str:
    """Strip control and bidirectional-format characters (newlines and tabs stay) from text that came from outside."""
    return "".join(c for c in value if c in "\n\t" or unicodedata.category(c) not in ("Cc", "Cf", "Zl", "Zp")).strip()


def _text(value: object, name: str, limit: int, *, required: bool = True) -> str:
    if value is None and not required:
        return ""
    if not isinstance(value, str):
        raise _bad(f"{name} must be text")
    value = sanitize_text(value)
    if required and not value:
        raise _bad(f"{name} is required")
    if len(value) > limit:
        raise _bad(f"{name} has at most {limit} characters")
    return value


def validate_rule(rule: object) -> dict:
    """A clean copy of a rule, or INVALID_INPUT naming the field."""
    if not isinstance(rule, dict):
        raise _bad("the rule must be an object")
    rule_id = rule.get("id")
    if not isinstance(rule_id, str) or len(rule_id) > MAX_ID or not ID_PATTERN.match(rule_id):
        raise _bad(f"id must be lowercase letters, digits and hyphens, at most {MAX_ID} characters")
    severity = rule.get("severity")
    if severity not in SEVERITIES:
        raise _bad("severity must be one of " + ", ".join(SEVERITIES))
    steps = rule.get("steps")
    if not isinstance(steps, list) or not 1 <= len(steps) <= MAX_STEPS:
        raise _bad(f"steps must be a list of 1 to {MAX_STEPS} steps")
    clean_steps = []
    for index, step in enumerate(steps, 1):
        if not isinstance(step, dict):
            raise _bad(f"step {index} must be an object")
        clean_steps.append({"task": _text(step.get("task"), f"step {index} task", MAX_TASK),
                            "skill": _text(step.get("skill"), f"step {index} skill", MAX_SKILL)})
    return {"id": rule_id, "title": _text(rule.get("title"), "title", MAX_TITLE), "severity": severity,
            "filter": _text(rule.get("filter"), "filter", MAX_FILTER, required=False), "steps": clean_steps}


def validate_description(value: object) -> str:
    return _text(value, "description", MAX_DESCRIPTION)


def validate_answer(answer: object) -> dict:
    """The agent's answer as clean data: verdict, optional score, bounded findings. Anything else is refused."""
    if not isinstance(answer, dict):
        raise _bad("the answer must be an object")
    if len(json.dumps(answer)) > MAX_ANSWER_BYTES:
        raise _bad("the answer is too large")
    if answer.get("verdict") not in VERDICTS:
        raise _bad("verdict must be one of " + ", ".join(VERDICTS))
    score = answer.get("score")
    if score is not None and (isinstance(score, bool) or not isinstance(score, int) or not 0 <= score <= 100):
        raise _bad("score must be a whole number from 0 to 100")
    findings = answer.get("findings", [])
    if not isinstance(findings, list) or len(findings) > MAX_FINDINGS:
        raise _bad(f"findings must be a list of at most {MAX_FINDINGS}")
    clean = []
    for index, finding in enumerate(findings, 1):
        if not isinstance(finding, dict) or finding.get("severity") not in SEVERITIES:
            raise _bad(f"finding {index} needs a severity of " + ", ".join(SEVERITIES))
        item = {"severity": finding["severity"]}
        for name, limit in FINDING_CAPS.items():
            item[name] = _text(finding.get(name), f"finding {index} {name}", limit, required=name == "title")
        clean.append(item)
    return {"verdict": answer["verdict"], "score": score, "findings": clean}
