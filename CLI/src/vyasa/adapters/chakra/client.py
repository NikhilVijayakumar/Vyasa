"""Bounded JSON subprocess transport for an optional configured Chakra CLI."""
from __future__ import annotations

import json
import os
import shlex
import subprocess
from collections.abc import Mapping

from vyasa.domain.index import IndexStoreError

CHAKRA_UNAVAILABLE = "CHAKRA_UNAVAILABLE"
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
DEFAULT_TIMEOUT_S = 30


def chakra_command(environ: Mapping[str, str] | None = None) -> list[str] | None:
    env = os.environ if environ is None else environ
    raw = (env.get("VYASA_CHAKRA_CLI") or env.get("CHAKRA_CLI") or "").strip()
    if not raw:
        return None
    return shlex.split(raw)


def call_chakra(environ: Mapping[str, str] | None, group: str, command: str, payload: dict,
                *, timeout_s: int = DEFAULT_TIMEOUT_S) -> dict:
    """Invoke ``<chakra-cli> <group> <command>`` with JSON on stdin and return parsed ``data``."""
    cmd = chakra_command(environ)
    if not cmd:
        raise IndexStoreError(CHAKRA_UNAVAILABLE, "Chakra CLI is not configured (set VYASA_CHAKRA_CLI).")
    try:
        proc = subprocess.run(
            [*cmd, group, command],
            input=json.dumps(payload).encode("utf-8"),
            capture_output=True,
            timeout=timeout_s,
            check=False,
        )
    except (OSError, subprocess.SubprocessError) as error:
        raise IndexStoreError(CHAKRA_UNAVAILABLE, "Chakra CLI could not be reached.") from error

    if len(proc.stdout) > MAX_RESPONSE_BYTES:
        raise IndexStoreError(CHAKRA_UNAVAILABLE, "Chakra CLI response exceeded 2 MiB limit.")
    try:
        parsed = json.loads(proc.stdout.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as error:
        raise IndexStoreError(CHAKRA_UNAVAILABLE, "Chakra CLI returned invalid JSON.") from error

    if not isinstance(parsed, dict) or not parsed.get("ok"):
        msg = (parsed.get("error") or {}).get("message") if isinstance(parsed, dict) else None
        raise IndexStoreError(CHAKRA_UNAVAILABLE, msg or f"Chakra CLI failed ({proc.returncode}).")
    data = parsed.get("data")
    return data if isinstance(data, dict) else {"result": data}
