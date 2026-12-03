"""Workspace rules: the shape of a rule, the answer an agent hands back, and the limits on both. Pure functions, no I/O."""
from __future__ import annotations

import json
import re
import unicodedata

from vyasa.domain.index import INVALID_INPUT, IndexStoreError

RULE_NOT_APPROVED = "RULE_NOT_APPROVED"
RUN_CLOSED = "RUN_CLOSED"

SEVERITIES = ("action", "attention", "info")
VERDICTS = ("pass", "fail", "unknown", "skipped")  # skipped: the rule does not apply to this repository
ID_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_ID, MAX_TITLE = 64, 120
MAX_AGENTS, MAX_TASKS, MAX_APPLIES, MAX_TASK_SKILLS = 6, 12, 12, 5
LIMITS = {"agent_id": 40, "role": 120, "goal": 500, "backstory": 1500, "task_title": 120, "task_description": 2000, "applies": 40}
MAX_DESCRIPTION = 2000
MAX_FINDINGS, MAX_ANSWER_BYTES = 50, 64 * 1024
FINDING_CAPS = {"title": 200, "location": 300, "evidence": 1000, "recommendation": 1000}
APPLIES = re.compile(r"^[a-z0-9][a-z0-9+#._ -]*$")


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
    """A clean copy of a rule (applicability, agent personas, tasks), or INVALID_INPUT naming the field."""
    if not isinstance(rule, dict):
        raise _bad("the rule must be an object")
    rule_id = rule.get("id")
    if not isinstance(rule_id, str) or len(rule_id) > MAX_ID or not ID_PATTERN.match(rule_id):
        raise _bad(f"id must be lowercase letters, digits and hyphens, at most {MAX_ID} characters")
    severity = rule.get("severity")
    if severity not in SEVERITIES:
        raise _bad("severity must be one of " + ", ".join(SEVERITIES))
    applies = rule.get("applies_to", [])
    if not isinstance(applies, list) or len(applies) > MAX_APPLIES:
        raise _bad(f"applies_to must be a list of at most {MAX_APPLIES} technologies or languages")
    clean_applies = []
    for item in applies:
        key = _text(item, "applies_to entry", LIMITS["applies"]).lower()
        if not APPLIES.match(key):
            raise _bad("applies_to entries are technology or language names such as electron, python, c++")
        if key not in clean_applies:
            clean_applies.append(key)
    agents = rule.get("agents")
    if not isinstance(agents, list) or not 1 <= len(agents) <= MAX_AGENTS:
        raise _bad(f"agents must be a list of 1 to {MAX_AGENTS} agents")
    clean_agents = []
    for index, agent in enumerate(agents, 1):
        if not isinstance(agent, dict):
            raise _bad(f"agent {index} must be an object")
        agent_id = agent.get("id")
        if not isinstance(agent_id, str) or len(agent_id) > LIMITS["agent_id"] or not ID_PATTERN.match(agent_id):
            raise _bad(f"agent {index} id must be lowercase letters, digits and hyphens")
        if any(a["id"] == agent_id for a in clean_agents):
            raise _bad(f"agent {index} repeats the id {agent_id}")
        clean_agents.append({"id": agent_id, "role": _text(agent.get("role"), f"agent {index} role", LIMITS["role"]),
                             "goal": _text(agent.get("goal"), f"agent {index} goal", LIMITS["goal"]),
                             "backstory": _text(agent.get("backstory"), f"agent {index} backstory", LIMITS["backstory"], required=False)})
    tasks = rule.get("tasks")
    if not isinstance(tasks, list) or not 1 <= len(tasks) <= MAX_TASKS:
        raise _bad(f"tasks must be a list of 1 to {MAX_TASKS} tasks")
    clean_tasks = []
    for index, task in enumerate(tasks, 1):
        if not isinstance(task, dict):
            raise _bad(f"task {index} must be an object")
        owner = task.get("agent")
        if not any(a["id"] == owner for a in clean_agents):
            raise _bad(f"task {index} must be given to one of the agents")
        skills = task.get("skills", [])
        if not isinstance(skills, list) or len(skills) > MAX_TASK_SKILLS or not all(isinstance(k, str) and len(k) <= MAX_ID and ID_PATTERN.match(k) for k in skills):
            raise _bad(f"task {index} skills must be a list of at most {MAX_TASK_SKILLS} skill ids")
        clean_tasks.append({"title": _text(task.get("title"), f"task {index} title", LIMITS["task_title"]),
                            "description": _text(task.get("description"), f"task {index} description", LIMITS["task_description"]), "agent": owner,
                            "skills": list(dict.fromkeys(skills))})
    return {"id": rule_id, "title": _text(rule.get("title"), "title", MAX_TITLE), "severity": severity, "applies_to": clean_applies,
            "agents": clean_agents, "tasks": clean_tasks}


def applies(rule: dict, repo: dict) -> bool:
    """A rule applies to a repository when it names no technology or language, or one of them is a technology or language of the repository."""
    wanted = rule.get("applies_to") or []
    if not wanted:
        return True
    have = {str(x).lower() for x in (repo.get("technologies") or []) + (repo.get("languages") or [])}
    if repo.get("primary_language"):
        have.add(str(repo["primary_language"]).lower())
    return any(w in have for w in wanted)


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
