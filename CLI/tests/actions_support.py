"""Call a runtime action with the argument names the retired tool tests used; shapes the response like a tool result."""

import asyncio
import json
import uuid
from types import SimpleNamespace

from nikhi.adhara_sutra import ApplicationTestClient

from vyasa.adapters.runtime.app import create_app

ACTIONS = {
    "search_projects": "project.search", "get_project": "project.get", "get_project_dependencies": "project.dependencies",
    "find_related_projects": "project.related", "get_profile_context": "project.context", "get_index_status": "index.status",
    "get_profile_guide": "profile.guide", "get_project_report": "project.report", "get_report_template": "report.template",
}


def call(index_file, name, arguments=None):
    """``index_file`` is the index path; its folder is the data directory. Returns ``is_error`` and ``structured_content``."""
    async def go():
        async with ApplicationTestClient(create_app({"VYASA_HOME": str(index_file.parent)}, name="vyasa-" + uuid.uuid4().hex)) as client:
            return await client.dispatch(ACTIONS.get(name, name), arguments or {})

    response = asyncio.run(go())
    if response["success"]:
        body, failed = response["data"], False
    else:
        body, failed = {"error": {"code": response["error"]["code"], "message": response["error"]["message"]}}, True
    return SimpleNamespace(is_error=failed, structured_content=body, content=[SimpleNamespace(text=json.dumps(body))])
