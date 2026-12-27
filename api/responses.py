"""Standard API response envelope builders (§5.9)."""

from __future__ import annotations

from typing import Any

from core.serialization import dumps_strict, utc_now_iso


def build_success(
    data: Any,
    *,
    snapshot_id: str | None = None,
    experiment_id: str | None = None,
    duration_ms: float = 0.0,
    source_ids: list[str] | None = None,
    warnings: list[str] | None = None,
) -> dict[str, Any]:
    """Construct an ApiSuccess envelope."""
    return {
        "ok": True,
        "data": data,
        "meta": {
            "snapshot_id": snapshot_id,
            "experiment_id": experiment_id,
            "generated_utc": utc_now_iso(),
            "duration_ms": round(max(0.0, float(duration_ms)), 3),
            "source_ids": list(source_ids) if source_ids is not None else [],
            "warnings": list(warnings) if warnings is not None else [],
        },
    }


def build_error(
    code: str,
    message: str,
    *,
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Construct an ApiError envelope."""
    return {
        "ok": False,
        "error": {
            "code": code,
            "message": message,
            "details": dict(details) if details else {},
        },
    }


def encode_json_response(payload: Any) -> bytes:
    """Serialize response payload as strict UTF-8 JSON bytes."""
    return dumps_strict(payload).encode("utf-8")
