"""Strict JSON, canonical serialization, SHA-256, and UTC helpers."""

from __future__ import annotations

import datetime
import hashlib
import json
import math
import os
import tempfile
from pathlib import Path
from typing import Any

import numpy as np


def utc_now_iso() -> str:
    """Return current UTC time formatted as ISO-8601 with trailing Z."""
    return (
        datetime.datetime.now(datetime.timezone.utc)
        .replace(microsecond=0)
        .isoformat()
        .replace("+00:00", "Z")
    )


def utc_now_ms() -> int:
    """Return current UTC epoch time in milliseconds."""
    return int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)


def normalize_for_json(value: Any) -> Any:
    """Recursively convert NumPy/dataclass/Path values into strict JSON primitives."""
    if value is None or isinstance(value, (bool, str, int)):
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError(f"Non-finite float value is forbidden in strict JSON: {value!r}")
        return value
    if isinstance(value, np.bool_):
        return bool(value)
    if isinstance(value, np.integer):
        return int(value)
    if isinstance(value, np.floating):
        fval = float(value)
        if not math.isfinite(fval):
            raise ValueError(f"Non-finite NumPy float is forbidden in strict JSON: {fval!r}")
        return fval
    if isinstance(value, np.ndarray):
        return [normalize_for_json(item) for item in value.tolist()]
    if isinstance(value, Path):
        return str(value)
    if hasattr(value, "to_dict") and callable(value.to_dict):
        return normalize_for_json(value.to_dict())
    if isinstance(value, dict):
        return {str(k): normalize_for_json(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [normalize_for_json(item) for item in value]
    raise TypeError(f"Unsupported type for strict JSON serialization: {type(value).__name__}")


def dumps_strict(payload: Any, *, indent: int | None = None) -> str:
    """Serialize payload as strict JSON (UTF-8 characters preserved, NaN/Inf forbidden)."""
    normalized = normalize_for_json(payload)
    return json.dumps(normalized, ensure_ascii=False, allow_nan=False, indent=indent)


def canonical_json(value: Any) -> bytes:
    """Canonical JSON encoding per blueprint §5.9."""
    normalized = normalize_for_json(value)
    return json.dumps(
        normalized,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
        allow_nan=False,
    ).encode("utf-8")


def sha256_bytes(data: bytes) -> str:
    """Return lowercase 64-char hex SHA-256 digest of bytes."""
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    """Return lowercase 64-char hex SHA-256 digest of a file."""
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while True:
            chunk = handle.read(65536)
            if not chunk:
                break
            digest.update(chunk)
    return digest.hexdigest()


def compute_experiment_id(
    *,
    engine: str,
    version: str,
    source_hashes: dict[str, str],
    parameters: dict[str, Any],
) -> str:
    """Compute deterministic SHA-256 experiment identifier per §5.9."""
    payload = {
        "engine": engine,
        "version": version,
        "source_hashes": source_hashes,
        "parameters": parameters,
    }
    return sha256_bytes(canonical_json(payload))


def loads_strict(raw: bytes | str) -> Any:
    """Parse JSON while rejecting NaN, Infinity, and -Infinity constants."""
    def _reject_constant(token: str) -> Any:
        raise ValueError(f"Non-standard JSON constant rejected: {token}")

    text = raw.decode("utf-8") if isinstance(raw, (bytes, bytearray)) else raw
    return json.loads(text, parse_constant=_reject_constant)


def atomic_write_bytes(path: Path, data: bytes) -> None:
    """Atomically write bytes to path using a temp file and os.replace."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def atomic_write_json(path: Path, payload: Any, *, indent: int | None = 2) -> None:
    """Atomically write strict JSON to path."""
    encoded = dumps_strict(payload, indent=indent).encode("utf-8")
    atomic_write_bytes(path, encoded)
