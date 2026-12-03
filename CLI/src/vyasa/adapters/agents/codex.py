"""Codex: ``~/.codex/sessions/**/*.jsonl``. ``token_count`` events carry cumulative totals; each record is the increase."""

from __future__ import annotations

from pathlib import Path

from vyasa.adapters.agents.jsonl import lines
from vyasa.domain.usage import DAY, Record, count

FIELDS = ("input_tokens", "cached_input_tokens", "output_tokens", "reasoning_output_tokens")


def sources(directory: Path) -> list[Path]:
    return sorted(directory.rglob("*.jsonl")) if directory.is_dir() else []


def read(path: Path) -> tuple[list[Record], int]:
    records: list[Record] = []
    skipped = 0
    session, folder, model = path.stem, "", ""
    previous = (0, 0, 0, 0)
    for entry in lines(path):
        if entry is None:
            skipped += 1
            continue
        payload = entry.get("payload")
        if not isinstance(payload, dict):
            continue
        kind = entry.get("type")
        if kind == "session_meta":
            session = str(payload.get("session_id") or payload.get("id") or session)
            folder = str(payload.get("cwd") or folder)
        elif kind == "turn_context":
            folder = str(payload.get("cwd") or folder)
            model = str(payload.get("model") or model)
        elif kind == "event_msg" and payload.get("type") == "token_count":
            info = payload.get("info")
            total = info.get("total_token_usage") if isinstance(info, dict) else None
            if not isinstance(total, dict):
                continue  # a rate-limit-only event
            now = tuple(count(total.get(n, 0)) for n in FIELDS)
            ts = entry.get("timestamp")
            if None in now or not isinstance(ts, str) or not DAY.match(ts[:10]):
                skipped += 1
                continue
            # A total that goes down means the counter restarted: the new total is the increase.
            delta = tuple(n - p if n >= p else n for n, p in zip(now, previous))
            previous = now
            if not any(delta):
                continue
            cached = min(delta[1], delta[0])
            records.append(Record("codex", session, ts[:10], ts, model, folder, delta[0] - cached, delta[2],
                                  cache_read=cached, reasoning=min(delta[3], delta[2])))
    return records, skipped
