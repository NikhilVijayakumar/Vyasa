"""Claude Code: ``~/.claude/projects/**/*.jsonl``. One record per assistant message carrying ``message.usage``."""

from __future__ import annotations

from pathlib import Path

from vyasa.adapters.agents.jsonl import lines
from vyasa.domain.usage import DAY, Record, count


def sources(directory: Path) -> list[Path]:
    return sorted(directory.rglob("*.jsonl")) if directory.is_dir() else []


def read(path: Path) -> tuple[list[Record], int]:
    """Records of one file and the number of lines skipped. A message logged twice in the file counts once (last wins)."""
    found: dict[str, Record] = {}
    anonymous: list[Record] = []
    skipped = 0
    for entry in lines(path):
        if entry is None:
            skipped += 1
            continue
        message = entry.get("message")
        usage = message.get("usage") if isinstance(message, dict) else None
        if entry.get("type") != "assistant" or not isinstance(usage, dict):
            continue  # not a model call: not a skipped record
        model = message.get("model")
        if model == "<synthetic>":
            continue
        ts = entry.get("timestamp")
        values = [count(usage.get(n, 0)) for n in ("input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens")]
        if not isinstance(ts, str) or not DAY.match(ts[:10]) or None in values or not isinstance(model, str):
            skipped += 1
            continue
        if not any(values):
            continue
        message_id, request_id = message.get("id"), entry.get("requestId")
        key = f"{message_id}|{request_id}" if isinstance(message_id, str) and message_id else None
        record = Record("claude", str(entry.get("sessionId") or path.stem), ts[:10], ts, model, str(entry.get("cwd") or ""),
                        values[0], values[1], values[2], values[3], key=key)
        if key:
            found[key] = record
        else:
            anonymous.append(record)
    return list(found.values()) + anonymous, skipped
