"""The Vyasa backend as an AdharaSutra application: one action per operation.

Results keep the shared envelope (``schema_version``, ``data``). A failure keeps its stable Vyasa code as the protocol
error ``code``; the framework labels such codes with the category ``internal``, so callers key on ``code`` alone.
"""

from __future__ import annotations

import os
from collections.abc import Callable, Mapping
from importlib.metadata import PackageNotFoundError, version

from nikhi.adhara_sutra import Application, ProtocolError

from vyasa.application import operations
from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workspace_config import ConfigError


def _no_payload(payload: dict) -> dict:
    if payload:
        raise ValueError("This action takes no input.")
    return payload


def _failure(error: Exception) -> ProtocolError:
    if isinstance(error, IndexStoreError):
        return ProtocolError(error.code, str(error).split(": ", 1)[-1])
    return ProtocolError(INVALID_INPUT, str(error))


def create_app(environ: Mapping[str, str] | None = None) -> Application:
    env = os.environ if environ is None else environ
    try:
        backend = version("vyasa")
    except PackageNotFoundError:
        backend = "0+unknown"
    app = Application("vyasa", backend)

    def action(name: str, run: Callable[[], dict]) -> None:
        @app.action(name, validate=_no_payload)
        def handler(payload, context):  # noqa: ARG001 - the framework passes both
            try:
                return run()
            except (IndexStoreError, ConfigError) as error:
                raise _failure(error) from None

        handler.__doc__ = f"Vyasa operation {name}."

    action("backend.version", operations.backend_version)
    action("backend.capabilities", operations.capabilities)
    action("technology.list", operations.technologies)
    action("workspace.list", lambda: operations.workspaces(env))
    action("index.status", lambda: operations.index_status(env))
    return app
