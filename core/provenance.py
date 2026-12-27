"""Provenance manifest loading, validation, and disk-integrity verification."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
from pathlib import Path
from typing import Any

SNAPSHOT_ID_RE = re.compile(r"^[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$")
SOURCE_ID_RE = re.compile(r"^SRC-[0-9]{2}$")
SHA256_RE = re.compile(r"^[a-f0-9]{64}$")
ISO_UTC_RE = re.compile(
    r"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?Z$"
)

VALID_FORMATS = frozenset({"json", "geojson", "csv", "html", "pdf", "text"})
VALID_STATUSES = frozenset({"verified", "failed", "pending", "cached"})
DATA_SOURCE_IDS = frozenset({"SRC-01", "SRC-02", "SRC-03", "SRC-04"})

MANIFEST_REQUIRED_KEYS = frozenset(
    {
        "schema_version",
        "snapshot_id",
        "created_utc",
        "previous_snapshot_id",
        "sources",
    }
)

SOURCE_REQUIRED_KEYS = frozenset(
    {
        "source_id",
        "title",
        "publisher",
        "exact_url_or_api_query",
        "license",
        "response_format",
        "verification_method",
        "used_in_modules",
        "exact_scientific_or_factual_claim",
        "status",
        "http_status",
        "retrieved_utc",
        "checked_utc",
        "sha256",
        "bytes",
        "record_count",
        "local_path",
        "evidence_path",
        "generated_ms",
        "assertions",
        "error",
    }
)


def utc_now_iso() -> str:
    """Return current UTC time formatted as RFC 3339 with trailing Z."""
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha256_bytes(payload: bytes) -> str:
    """Compute lowercase hexadecimal SHA-256 digest of raw bytes."""
    return hashlib.sha256(payload).hexdigest()


def sha256_file(path: Path) -> tuple[str, int]:
    """Compute SHA-256 digest and exact byte length of a file on disk."""
    digest = hashlib.sha256()
    total = 0
    with path.open("rb") as handle:
        while True:
            chunk = handle.read(65536)
            if not chunk:
                break
            digest.update(chunk)
            total += len(chunk)
    return digest.hexdigest(), total


def expand_registry(raw_registry: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """Expand normalized column/row source registry into a dict keyed by source_id."""
    columns = raw_registry.get("columns")
    rows = raw_registry.get("rows")
    if not isinstance(columns, list) or not isinstance(rows, list):
        raise ValueError("Source registry must define 'columns' and 'rows' lists.")
    expanded: dict[str, dict[str, Any]] = {}
    for idx, row in enumerate(rows):
        if not isinstance(row, list) or len(row) != len(columns):
            raise ValueError(f"Registry row {idx} does not match column count.")
        entry = dict(zip(columns, row))
        source_id = entry.get("source_id")
        if not isinstance(source_id, str) or not SOURCE_ID_RE.match(source_id):
            raise ValueError(f"Invalid source_id at row {idx}: {source_id!r}")
        if source_id in expanded:
            raise ValueError(f"Duplicate source_id in registry: {source_id}")
        url = entry.get("exact_url_or_api_query")
        if raw_registry.get("require_https", True) and (
            not isinstance(url, str) or not url.startswith("https://")
        ):
            raise ValueError(f"Source {source_id} URL must use HTTPS: {url!r}")
        expanded[source_id] = entry
    return expanded


def load_registry(path: Path) -> dict[str, dict[str, Any]]:
    """Load and expand config/sources.json."""
    raw = json.loads(path.read_text(encoding="utf-8"))
    return expand_registry(raw)


def load_manifest(data_dir: Path) -> dict[str, Any]:
    """Load the active provenance manifest from data/provenance_manifest.json."""
    manifest_path = data_dir / "provenance_manifest.json"
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Provenance manifest not found: {manifest_path}")
    return json.loads(manifest_path.read_text(encoding="utf-8"))


def resolve_data_path(data_dir: Path, relative_path: str) -> Path:
    """Resolve a manifest-relative path safely inside data_dir."""
    if not relative_path or relative_path.startswith(("/", "\\")):
        raise ValueError(f"Manifest path must be relative: {relative_path!r}")
    base = data_dir.resolve()
    target = (base / relative_path).resolve()
    try:
        target.relative_to(base)
    except ValueError as exc:
        raise ValueError(f"Manifest path escapes data directory: {relative_path!r}") from exc
    return target


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _is_iso_utc(value: Any) -> bool:
    return isinstance(value, str) and bool(ISO_UTC_RE.match(value))


def validate_manifest(
    manifest: dict[str, Any],
    *,
    registry: dict[str, dict[str, Any]] | None = None,
    data_dir: Path | None = None,
    verify_files: bool = True,
) -> list[str]:
    """Validate manifest schema and semantic provenance invariants.

    Returns a list of error strings. An empty list means valid.
    """
    errors: list[str] = []
    if not isinstance(manifest, dict):
        return ["Manifest root must be a JSON object."]

    missing_top = MANIFEST_REQUIRED_KEYS - set(manifest.keys())
    extra_top = set(manifest.keys()) - MANIFEST_REQUIRED_KEYS
    if missing_top:
        errors.append(f"Manifest missing keys: {sorted(missing_top)}")
    if extra_top:
        errors.append(f"Manifest unexpected keys: {sorted(extra_top)}")

    if manifest.get("schema_version") != "1.0":
        errors.append(f"Invalid schema_version: {manifest.get('schema_version')!r}")

    snapshot_id = manifest.get("snapshot_id")
    if not isinstance(snapshot_id, str) or not SNAPSHOT_ID_RE.match(snapshot_id):
        errors.append(f"Invalid snapshot_id format: {snapshot_id!r}")

    if not _is_iso_utc(manifest.get("created_utc")):
        errors.append(f"Invalid created_utc timestamp: {manifest.get('created_utc')!r}")

    prev_id = manifest.get("previous_snapshot_id")
    if prev_id is not None and not isinstance(prev_id, str):
        errors.append("previous_snapshot_id must be string or null.")

    sources = manifest.get("sources")
    if not isinstance(sources, list) or len(sources) < 1:
        errors.append("sources must be a non-empty array.")
        return errors

    seen_ids: set[str] = set()
    for idx, src in enumerate(sources):
        prefix = f"sources[{idx}]"
        if not isinstance(src, dict):
            errors.append(f"{prefix}: must be an object.")
            continue

        sid = src.get("source_id")
        if isinstance(sid, str) and SOURCE_ID_RE.match(sid):
            prefix = f"{sid}"
        else:
            errors.append(f"{prefix}: invalid source_id {sid!r}")
            continue

        if sid in seen_ids:
            errors.append(f"{prefix}: duplicate source_id in manifest.")
        seen_ids.add(sid)

        if registry is not None and sid not in registry:
            errors.append(f"{prefix}: source_id not found in registry.")

        missing = SOURCE_REQUIRED_KEYS - set(src.keys())
        extra = set(src.keys()) - SOURCE_REQUIRED_KEYS
        if missing:
            errors.append(f"{prefix}: missing keys {sorted(missing)}")
        if extra:
            errors.append(f"{prefix}: unexpected keys {sorted(extra)}")

        for str_key in ("title", "publisher"):
            val = src.get(str_key)
            if not isinstance(val, str) or not val:
                errors.append(f"{prefix}: {str_key} must be a non-empty string.")

        url = src.get("exact_url_or_api_query")
        if not isinstance(url, str) or not url.startswith("https://"):
            errors.append(f"{prefix}: exact_url_or_api_query must start with https://.")
        elif registry is not None and sid in registry:
            if url != registry[sid]["exact_url_or_api_query"]:
                errors.append(f"{prefix}: URL does not match registry.")

        if src.get("response_format") not in VALID_FORMATS:
            errors.append(f"{prefix}: invalid response_format {src.get('response_format')!r}")

        used = src.get("used_in_modules")
        if not isinstance(used, list) or not used or not all(isinstance(x, str) for x in used):
            errors.append(f"{prefix}: used_in_modules must be a non-empty list of strings.")

        status = src.get("status")
        if status not in VALID_STATUSES:
            errors.append(f"{prefix}: invalid status {status!r}")

        http_status = src.get("http_status")
        if http_status is not None and (not _is_int(http_status) or not (100 <= http_status <= 599)):
            errors.append(f"{prefix}: invalid http_status {http_status!r}")

        retrieved = src.get("retrieved_utc")
        if retrieved is not None and not _is_iso_utc(retrieved):
            errors.append(f"{prefix}: invalid retrieved_utc {retrieved!r}")

        if not _is_iso_utc(src.get("checked_utc")):
            errors.append(f"{prefix}: invalid checked_utc {src.get('checked_utc')!r}")

        digest = src.get("sha256")
        if digest is not None and (not isinstance(digest, str) or not SHA256_RE.match(digest)):
            errors.append(f"{prefix}: invalid sha256 {digest!r}")

        byte_count = src.get("bytes")
        if byte_count is not None and (not _is_int(byte_count) or byte_count < 0):
            errors.append(f"{prefix}: invalid bytes {byte_count!r}")

        record_count = src.get("record_count")
        if record_count is not None and (not _is_int(record_count) or record_count < 0):
            errors.append(f"{prefix}: invalid record_count {record_count!r}")

        local_path = src.get("local_path")
        if local_path is not None and (
            not isinstance(local_path, str) or not local_path.startswith("verified/")
        ):
            errors.append(f"{prefix}: local_path must start with 'verified/' or be null.")

        evidence_path = src.get("evidence_path")
        if evidence_path is not None and (
            not isinstance(evidence_path, str) or not evidence_path.startswith("evidence/")
        ):
            errors.append(f"{prefix}: evidence_path must start with 'evidence/' or be null.")

        gen_ms = src.get("generated_ms")
        if gen_ms is not None and not _is_int(gen_ms):
            errors.append(f"{prefix}: generated_ms must be int or null.")

        assertions = src.get("assertions")
        if not isinstance(assertions, list):
            errors.append(f"{prefix}: assertions must be a list.")
        else:
            for a_idx, assertion in enumerate(assertions):
                if (
                    not isinstance(assertion, dict)
                    or set(assertion.keys()) != {"name", "passed"}
                    or not isinstance(assertion["name"], str)
                    or not isinstance(assertion["passed"], bool)
                ):
                    errors.append(f"{prefix}: invalid assertions[{a_idx}].")

        err_val = src.get("error")
        if err_val is not None and not isinstance(err_val, str):
            errors.append(f"{prefix}: error must be string or null.")

        if status in ("verified", "cached"):
            if http_status != 200:
                errors.append(f"{prefix}: {status} source must have http_status == 200.")
            if not isinstance(digest, str) or not SHA256_RE.match(digest):
                errors.append(f"{prefix}: {status} source must have valid 64-hex sha256.")
            if not _is_iso_utc(retrieved):
                errors.append(f"{prefix}: {status} source must have valid retrieved_utc.")
            if not _is_int(byte_count) or byte_count < 1:
                errors.append(f"{prefix}: {status} source must have bytes >= 1.")
            if not isinstance(assertions, list) or not assertions:
                errors.append(f"{prefix}: {status} source must have at least one assertion.")
            elif not all(
                isinstance(a, dict) and a.get("passed") is True for a in assertions
            ):
                errors.append(f"{prefix}: {status} source must have all assertions passing.")

            if sid in DATA_SOURCE_IDS:
                if local_path is None:
                    errors.append(f"{prefix}: verified data source must have local_path.")
                if record_count is None:
                    errors.append(f"{prefix}: verified data source must have record_count.")

        if verify_files and data_dir is not None:
            if isinstance(local_path, str):
                try:
                    resolved = resolve_data_path(data_dir, local_path)
                except ValueError as exc:
                    errors.append(f"{prefix}: {exc}")
                else:
                    if not resolved.is_file():
                        errors.append(f"{prefix}: local_path missing on disk: {local_path}")
                    elif status in ("verified", "cached"):
                        disk_sha, disk_bytes = sha256_file(resolved)
                        if disk_sha != digest:
                            errors.append(
                                f"{prefix}: SHA-256 mismatch on disk "
                                f"(manifest={digest}, disk={disk_sha})."
                            )
                        if disk_bytes != byte_count:
                            errors.append(
                                f"{prefix}: byte-count mismatch on disk "
                                f"(manifest={byte_count}, disk={disk_bytes})."
                            )
            if isinstance(evidence_path, str):
                try:
                    ev_resolved = resolve_data_path(data_dir, evidence_path)
                except ValueError as exc:
                    errors.append(f"{prefix}: {exc}")
                else:
                    if not ev_resolved.is_file():
                        errors.append(
                            f"{prefix}: evidence_path missing on disk: {evidence_path}"
                        )

    return errors


def record_failed_refresh(
    data_dir: Path,
    *,
    reason: str,
    details: dict[str, Any] | None = None,
) -> Path:
    """Persist failed refresh telemetry separately from the active verified manifest."""
    log_dir = data_dir / "refresh_failures"
    log_dir.mkdir(parents=True, exist_ok=True)
    ts = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = log_dir / f"{ts}.json"
    record = {
        "recorded_utc": utc_now_iso(),
        "reason": reason,
        "details": details or {},
    }
    out_path.write_text(
        json.dumps(record, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    return out_path
