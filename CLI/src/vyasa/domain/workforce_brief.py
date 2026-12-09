"""Local workforce brief assembly, UTF-8 boundary cutting, and run result validation.

Pure functions, no I/O. Agent output and evidence are validated as untrusted data.
"""
from __future__ import annotations

import hashlib

from vyasa.domain.index import INVALID_INPUT, IndexStoreError
from vyasa.domain.workforce import _bad, _identifier, _text

RUN_CLOSED = "RUN_CLOSED"

TOTAL_CAP = 128 * 1024
PER_SOURCE_CAP = 24 * 1024
OPENSPEC_CAP = 24 * 1024
OPENSPEC_MAX_FILES = 32
EARLIER_CAP = 32 * 1024
EARLIER_MAX_TASKS = 12

MAX_HARNESS = 80
MAX_MODEL = 120
MAX_OUTPUT = 64 * 1024
MAX_EVIDENCE = 50
MAX_EVIDENCE_KIND = 40
MAX_EVIDENCE_LOC = 300
MAX_EVIDENCE_SUMMARY = 1000
MAX_ELAPSED_MS = 2_592_000_000
MAX_TOKENS = 1_000_000_000
OUTCOMES = ("completed", "failed", "blocked", "unknown")


def cut_utf8(text: str, limit: int) -> tuple[str, int, int]:
    """Return ``(kept_text, kept_bytes, original_bytes)`` cut cleanly at a UTF-8 character boundary."""
    raw = text.encode("utf-8")
    original = len(raw)
    if original <= limit:
        return text, original, original
    if limit <= 0:
        return "", 0, original
    kept = raw[:limit].decode("utf-8", errors="ignore")
    return kept, len(kept.encode("utf-8")), original


def assemble_brief(entries: list[dict]) -> dict:
    """Assemble bounded brief text in fixed source order, reporting ``sources``, ``cut``, and ``missing``.

    Each entry is ``{"kind": str, "source": str, "text": str | None, "reason": str | None}``.
    Entries with ``text is None`` are recorded in ``missing``.
    """
    sources: list[dict] = []
    cut: list[dict] = []
    missing: list[dict] = []
    chunks: list[str] = []
    used_total = 0
    used_openspec = 0
    used_earlier = 0
    openspec_count = 0
    earlier_count = 0

    for entry in entries:
        kind = entry["kind"]
        source = entry["source"]
        text = entry.get("text")
        if text is None:
            missing.append({"kind": kind, "source": source, "reason": entry.get("reason") or "not_found"})
            continue

        orig_bytes = len(text.encode("utf-8"))

        # Enforce source-count caps for openspec and earlier_output
        if kind == "openspec":
            if openspec_count >= OPENSPEC_MAX_FILES:
                cut.append({"kind": kind, "source": source, "reason": "source_limit", "kept_bytes": 0, "original_bytes": orig_bytes})
                continue
            openspec_count += 1
        elif kind == "earlier_output":
            if earlier_count >= EARLIER_MAX_TASKS:
                cut.append({"kind": kind, "source": source, "reason": "source_limit", "kept_bytes": 0, "original_bytes": orig_bytes})
                continue
            earlier_count += 1

        # Determine effective byte budget for this source's body
        header = f"## {kind}: {source}\n"
        header_bytes = len(header.encode("utf-8"))
        sep_bytes = 2 if chunks else 0

        budget = PER_SOURCE_CAP
        reason = "per_source_cap"

        if kind == "openspec":
            rem_os = OPENSPEC_CAP - used_openspec
            if rem_os < budget:
                budget = max(0, rem_os)
                reason = "per_source_cap"
        elif kind == "earlier_output":
            rem_ear = EARLIER_CAP - used_earlier
            if rem_ear < budget:
                budget = max(0, rem_ear)
                reason = "per_source_cap"

        # Reserve worst-case marker space if cutting may be needed
        marker_reserve = 80
        rem_total = TOTAL_CAP - used_total - sep_bytes - header_bytes
        if rem_total < budget:
            budget = max(0, rem_total)
            reason = "total_cap"

        if orig_bytes <= budget:
            kept_text, kept_bytes = text, orig_bytes
            block = header + kept_text
        else:
            body_budget = max(0, budget - marker_reserve)
            kept_text, kept_bytes, _ = cut_utf8(text, body_budget)
            if kept_bytes == 0:
                cut.append({"kind": kind, "source": source, "reason": reason, "kept_bytes": 0, "original_bytes": orig_bytes})
                continue
            marker = f"\n[... cut: kept {kept_bytes} of {orig_bytes} bytes ...]"
            block = header + kept_text + marker
            if len(block.encode("utf-8")) + sep_bytes > TOTAL_CAP - used_total:
                cut.append({"kind": kind, "source": source, "reason": "total_cap", "kept_bytes": 0, "original_bytes": orig_bytes})
                continue
            cut.append({"kind": kind, "source": source, "reason": reason, "kept_bytes": kept_bytes, "original_bytes": orig_bytes})

        block_bytes = len(block.encode("utf-8"))
        chunks.append(block)
        used_total += sep_bytes + block_bytes
        if kind == "openspec":
            used_openspec += kept_bytes
        elif kind == "earlier_output":
            used_earlier += kept_bytes
        sources.append({"kind": kind, "source": source, "bytes": kept_bytes})

    full_text = "\n\n".join(chunks)
    encoded = full_text.encode("utf-8")
    return {
        "text": full_text,
        "hash": hashlib.sha256(encoded).hexdigest(),
        "bytes": len(encoded),
        "sources": sources,
        "cut": cut,
        "missing": missing,
    }


def validate_harness(value: object) -> str:
    return _text(value, "harness", MAX_HARNESS)


def validate_openspec_change(value: object) -> str | None:
    if value is None or value == "":
        return None
    return _identifier(value, "openspec_change")


def validate_submission(result: object) -> dict:
    """Validate and bound untrusted agent submission result."""
    if not isinstance(result, dict):
        raise _bad("the submission result must be an object")
    outcome = result.get("outcome")
    if outcome not in OUTCOMES:
        raise _bad("outcome must be one of " + ", ".join(OUTCOMES))

    output = result.get("output")
    if not isinstance(output, str) or not output.strip():
        raise _bad("output is required and must be non-empty text")
    output = output.strip()
    if len(output.encode("utf-8")) > MAX_OUTPUT:
        raise _bad(f"output has at most {MAX_OUTPUT} bytes")

    raw_evidence = result.get("evidence")
    if not isinstance(raw_evidence, list):
        raise _bad("evidence is required and must be a list")
    if len(raw_evidence) > MAX_EVIDENCE:
        raise _bad(f"evidence has at most {MAX_EVIDENCE} items")
    evidence: list[dict] = []
    for index, item in enumerate(raw_evidence, 1):
        if not isinstance(item, dict):
            raise _bad(f"evidence {index} must be an object")
        evidence.append({
            "kind": _text(item.get("kind"), f"evidence {index} kind", MAX_EVIDENCE_KIND),
            "location": _text(item.get("location"), f"evidence {index} location", MAX_EVIDENCE_LOC),
            "summary": _text(item.get("summary"), f"evidence {index} summary", MAX_EVIDENCE_SUMMARY),
        })

    elapsed_ms = result.get("elapsed_ms")
    if elapsed_ms is not None:
        if isinstance(elapsed_ms, bool) or not isinstance(elapsed_ms, int) or elapsed_ms < 0 or elapsed_ms > MAX_ELAPSED_MS:
            raise IndexStoreError(INVALID_INPUT, f"elapsed_ms must be an integer between 0 and {MAX_ELAPSED_MS}")

    tokens = result.get("tokens")
    if tokens is not None:
        if isinstance(tokens, bool) or not isinstance(tokens, int) or tokens < 0 or tokens > MAX_TOKENS:
            raise IndexStoreError(INVALID_INPUT, f"tokens must be an integer between 0 and {MAX_TOKENS}")

    model_raw = result.get("model")
    model = None if model_raw in (None, "") else _text(model_raw, "model", MAX_MODEL)

    tokens_in = result.get("tokens_in")
    if tokens_in is not None:
        if isinstance(tokens_in, bool) or not isinstance(tokens_in, int) or tokens_in < 0 or tokens_in > MAX_TOKENS:
            raise IndexStoreError(INVALID_INPUT, f"tokens_in must be an integer between 0 and {MAX_TOKENS}")

    tokens_out = result.get("tokens_out")
    if tokens_out is not None:
        if isinstance(tokens_out, bool) or not isinstance(tokens_out, int) or tokens_out < 0 or tokens_out > MAX_TOKENS:
            raise IndexStoreError(INVALID_INPUT, f"tokens_out must be an integer between 0 and {MAX_TOKENS}")

    if tokens is None and tokens_in is not None and tokens_out is not None:
        tokens = tokens_in + tokens_out

    return {
        "outcome": outcome,
        "output": output,
        "output_sha256": hashlib.sha256(output.encode("utf-8")).hexdigest(),
        "evidence": evidence,
        "elapsed_ms": elapsed_ms,
        "tokens": tokens,
        "model": model,
        "tokens_in": tokens_in,
        "tokens_out": tokens_out,
    }
