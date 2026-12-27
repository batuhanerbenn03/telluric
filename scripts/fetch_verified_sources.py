"""Fetch, validate, checksum-verify, and atomically publish TELLURIC sources.

Implements the exact contract in design/ASTRA_63_BLUEPRINT.md §5.5.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import html.parser
import io
import json
import math
import os
import re
import shutil
import sys
import tempfile
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

# Allow direct execution via `python scripts/fetch_verified_sources.py`.
_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from core.provenance import (  # noqa: E402
    DATA_SOURCE_IDS,
    load_manifest,
    load_registry as _load_registry_core,
    record_failed_refresh,
    sha256_file,
    utc_now_iso,
    validate_manifest,
)

USER_AGENT = "TELLURIC-ResearchLab/1.0 (https://127.0.0.1:8780; scientific provenance verifier)"
RETRY_WAITS = (1.0, 3.0)
MAX_RETRY_AFTER_SECONDS = 30.0
WHITESPACE_RE = re.compile(r"\s+")
CHARSET_RE = re.compile(r"charset=([A-Za-z0-9_.\-]+)", re.IGNORECASE)


class _TextExtractor(html.parser.HTMLParser):
    """Strip HTML tags and ignore script/style blocks for assertion matching."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._skip_depth = 0
        self._chunks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() in ("script", "style", "noscript"):
            self._skip_depth += 1

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() in ("script", "style", "noscript") and self._skip_depth > 0:
            self._skip_depth -= 1

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0 and data:
            self._chunks.append(data)

    def get_text(self) -> str:
        return " ".join(self._chunks)


def _normalize_text(text: str) -> str:
    return WHITESPACE_RE.sub(" ", unicodedata.normalize("NFKC", text)).strip().casefold()


def _detect_encoding(headers: dict[str, str] | None = None) -> str:
    if not headers:
        return "utf-8"
    content_type = headers.get("content-type", "") or headers.get("Content-Type", "")
    match = CHARSET_RE.search(content_type)
    if match:
        return match.group(1)
    return "utf-8"


def _decode_payload(payload: bytes, encoding: str = "utf-8") -> str:
    try:
        return payload.decode(encoding, errors="replace")
    except LookupError:
        return payload.decode("utf-8", errors="replace")


def _extract_html_text(raw_text: str) -> str:
    parser = _TextExtractor()
    parser.feed(raw_text)
    parser.close()
    return parser.get_text()


def _make_snapshot_id(seed_bytes: bytes) -> str:
    ts = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    suffix = hashlib.sha256(seed_bytes).hexdigest()[:12]
    return f"{ts}-{suffix}"


def _file_extension(response_format: str) -> str:
    mapping = {
        "geojson": "geojson",
        "json": "json",
        "csv": "csv",
        "html": "html",
        "pdf": "pdf",
        "text": "txt",
    }
    return mapping.get(response_format, "bin")


def _is_finite_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
    )


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _validate_position_list(positions: Any) -> bool:
    if not isinstance(positions, list) or len(positions) < 2:
        return False
    for pos in positions:
        if not isinstance(pos, list) or len(pos) < 2:
            return False
        if not (_is_finite_number(pos[0]) and _is_finite_number(pos[1])):
            return False
    return True


def _validate_geojson_geometry(geometry: Any) -> bool:
    if not isinstance(geometry, dict):
        return False
    gtype = geometry.get("type")
    coords = geometry.get("coordinates")
    if gtype == "Polygon":
        return isinstance(coords, list) and len(coords) >= 1 and all(
            _validate_position_list(ring) for ring in coords
        )
    if gtype == "MultiPolygon":
        return isinstance(coords, list) and len(coords) >= 1 and all(
            isinstance(poly, list) and len(poly) >= 1 and all(
                _validate_position_list(ring) for ring in poly
            )
            for poly in coords
        )
    return False


def load_registry(path: Path) -> dict[str, dict[str, Any]]:
    """Load and expand config/sources.json into a dict keyed by source_id."""
    return _load_registry_core(path)


def sha256_bytes(payload: bytes) -> str:
    """Compute lowercase hexadecimal SHA-256 digest of raw bytes."""
    return hashlib.sha256(payload).hexdigest()


def fetch_bytes(
    url: str,
    *,
    timeout_seconds: float = 20.0,
    max_bytes: int = 25_000_000,
    attempts: int = 3,
) -> tuple[bytes, int, dict[str, str], str]:
    """Fetch raw bytes from an HTTPS URL using stdlib TLS client with retries.

    Returns (payload, http_status, lower_case_headers, retrieved_utc).
    """
    if not isinstance(url, str) or not url.startswith("https://"):
        raise ValueError(f"Only HTTPS URLs are permitted: {url!r}")

    last_error: Exception | None = None
    for attempt in range(attempts):
        request = urllib.request.Request(
            url,
            method="GET",
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "*/*",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
                status = int(response.getcode() or 0)
                headers = {k.lower(): v for k, v in response.headers.items()}
                if status != 200:
                    raise urllib.error.HTTPError(
                        url, status, f"Unexpected HTTP status {status}", response.headers, None
                    )
                data = response.read(max_bytes + 1)
                if len(data) > max_bytes:
                    raise ValueError(
                        f"Response exceeded max_bytes={max_bytes} for {url}"
                    )
                return data, status, headers, utc_now_iso()
        except urllib.error.HTTPError as exc:
            last_error = exc
            code = int(exc.code)
            if attempt + 1 >= attempts:
                raise
            if code == 429:
                retry_after_raw = exc.headers.get("Retry-After") if exc.headers else None
                wait = RETRY_WAITS[min(attempt, len(RETRY_WAITS) - 1)]
                if retry_after_raw:
                    try:
                        parsed = float(retry_after_raw)
                        wait = min(max(0.5, parsed), MAX_RETRY_AFTER_SECONDS)
                    except ValueError:
                        pass
                time.sleep(wait)
                continue
            if code in (500, 502, 503, 504):
                time.sleep(RETRY_WAITS[min(attempt, len(RETRY_WAITS) - 1)])
                continue
            # Non-retryable 4xx error
            raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
            if attempt + 1 >= attempts:
                raise
            time.sleep(RETRY_WAITS[min(attempt, len(RETRY_WAITS) - 1)])

    if last_error is not None:
        raise last_error
    raise RuntimeError(f"Failed to fetch {url} after {attempts} attempts.")


def validate_payload(
    source: dict[str, Any],
    payload: bytes,
    *,
    encoding: str = "utf-8",
) -> dict[str, Any]:
    """Validate downloaded payload according to source verification_method.

    Returns dict with keys: passed (bool), assertions (list[{name, passed}]),
    record_count (int|None), generated_ms (int|None), error (str|None).
    """
    method = str(source.get("verification_method", ""))
    assertions: list[dict[str, Any]] = []
    record_count: int | None = None
    generated_ms: int | None = None
    error: str | None = None

    def add_assertion(name: str, passed: bool) -> None:
        assertions.append({"name": name, "passed": bool(passed)})

    try:
        if method in ("feed_month", "feed_one"):
            obj = json.loads(payload.decode("utf-8"))
            is_fc = isinstance(obj, dict) and obj.get("type") == "FeatureCollection"
            add_assertion("geojson_feature_collection", is_fc)
            meta = obj.get("metadata") if isinstance(obj, dict) else None
            status_ok = isinstance(meta, dict) and meta.get("status") == 200
            add_assertion("metadata_status_200", status_ok)
            if isinstance(meta, dict) and _is_int(meta.get("generated")):
                generated_ms = meta["generated"]
            features = obj.get("features") if isinstance(obj, dict) else None
            feats_ok = isinstance(features, list)
            add_assertion("features_array", feats_ok)
            if feats_ok:
                record_count = len(features)
                if method == "feed_month":
                    meta_count = meta.get("count") if isinstance(meta, dict) else None
                    add_assertion("metadata_count_matches", meta_count == record_count)
                else:
                    add_assertion("features_length_one", record_count == 1)

                seen_ids: set[str] = set()
                valid_events = True
                for feat in features:
                    if not isinstance(feat, dict):
                        valid_events = False
                        break
                    eid = feat.get("id")
                    if not isinstance(eid, str) or not eid.strip() or eid in seen_ids:
                        valid_events = False
                        break
                    seen_ids.add(eid)
                    geom = feat.get("geometry")
                    if not isinstance(geom, dict) or geom.get("type") != "Point":
                        valid_events = False
                        break
                    coords = geom.get("coordinates")
                    if (
                        not isinstance(coords, list)
                        or len(coords) < 3
                        or not all(_is_finite_number(c) for c in coords[:3])
                        or not (-180.0 <= float(coords[0]) <= 180.0)
                        or not (-90.0 <= float(coords[1]) <= 90.0)
                    ):
                        valid_events = False
                        break
                    props = feat.get("properties")
                    if (
                        not isinstance(props, dict)
                        or not _is_int(props.get("time"))
                        or not _is_int(props.get("updated"))
                    ):
                        valid_events = False
                        break
                add_assertion("valid_event_geometry_and_ids", valid_events)

        elif method == "city35":
            arr = json.loads(payload.decode("utf-8"))
            is_arr = isinstance(arr, list)
            add_assertion("json_array", is_arr)
            if is_arr:
                record_count = len(arr)
                matches = [
                    r for r in arr if isinstance(r, dict) and str(r.get("plate")) == "35"
                ]
                add_assertion("exactly_one_plate_35", len(matches) == 1)
                if len(matches) == 1:
                    try:
                        lat = float(matches[0]["latitude"])
                        lon = float(matches[0]["longitude"])
                        coords_ok = (
                            math.isfinite(lat)
                            and math.isfinite(lon)
                            and -90.0 <= lat <= 90.0
                            and -180.0 <= lon <= 180.0
                        )
                    except (KeyError, TypeError, ValueError):
                        coords_ok = False
                    add_assertion("finite_plate_35_coordinates", coords_ok)

        elif method == "world_polygons":
            obj = json.loads(payload.decode("utf-8"))
            is_fc = isinstance(obj, dict) and obj.get("type") == "FeatureCollection"
            add_assertion("geojson_feature_collection", is_fc)
            features = obj.get("features") if isinstance(obj, dict) else None
            feats_ok = isinstance(features, list) and len(features) > 0
            add_assertion("features_non_empty", feats_ok)
            if feats_ok:
                record_count = len(features)
                geoms_ok = all(
                    isinstance(f, dict) and _validate_geojson_geometry(f.get("geometry"))
                    for f in features
                )
                add_assertion("valid_polygon_or_multipolygon", geoms_ok)

        elif method.startswith("contains:"):
            terms_raw = method[len("contains:") :]
            terms = [t.strip() for t in terms_raw.split("|") if t.strip()]
            raw_text = _decode_payload(payload, encoding)
            is_html = source.get("response_format") == "html"
            stripped_norm = _normalize_text(_extract_html_text(raw_text) if is_html else raw_text)
            raw_norm = _normalize_text(raw_text)
            for term in terms:
                term_norm = _normalize_text(term)
                found = (term_norm in stripped_norm) or (term_norm in raw_norm)
                add_assertion(f"contains:{term}", found)

        elif method.startswith("pdf:"):
            terms_raw = method[len("pdf:") :]
            terms = [t.strip() for t in terms_raw.split("|") if t.strip()]
            is_pdf = payload.startswith(b"%PDF-")
            add_assertion("pdf_signature", is_pdf)
            if is_pdf:
                from pypdf import PdfReader

                reader = PdfReader(io.BytesIO(payload))
                page_texts = []
                for page in reader.pages:
                    extracted = page.extract_text() or ""
                    page_texts.append(extracted)
                full_norm = _normalize_text(" ".join(page_texts))
                for term in terms:
                    term_norm = _normalize_text(term)
                    add_assertion(f"pdf_contains:{term}", term_norm in full_norm)

        else:
            add_assertion(f"unknown_method:{method}", False)
            error = f"Unsupported verification_method: {method}"

    except Exception as exc:
        error = f"{type(exc).__name__}: {exc}"
        if not assertions:
            add_assertion("payload_parse", False)
        else:
            add_assertion("payload_parse", False)

    passed = bool(assertions) and all(a["passed"] for a in assertions) and error is None
    if not passed and error is None:
        failed_names = [a["name"] for a in assertions if not a["passed"]]
        error = f"Assertion(s) failed: {', '.join(failed_names)}"

    return {
        "passed": passed,
        "assertions": assertions,
        "record_count": record_count,
        "generated_ms": generated_ms,
        "error": error,
    }


def _base_record(source: dict[str, Any], checked_utc: str) -> dict[str, Any]:
    return {
        "source_id": source["source_id"],
        "title": source["title"],
        "publisher": source["publisher"],
        "exact_url_or_api_query": source["exact_url_or_api_query"],
        "license": source["license"],
        "response_format": source["response_format"],
        "verification_method": source["verification_method"],
        "used_in_modules": list(source["used_in_modules"]),
        "exact_scientific_or_factual_claim": source["exact_scientific_or_factual_claim"],
        "status": "pending",
        "http_status": None,
        "retrieved_utc": None,
        "checked_utc": checked_utc,
        "sha256": None,
        "bytes": None,
        "record_count": None,
        "local_path": None,
        "evidence_path": None,
        "generated_ms": None,
        "assertions": [],
        "error": None,
    }


def verify_source(source: dict[str, Any], *, staging_dir: Path) -> dict[str, Any]:
    """Fetch, validate, and stage a single data source file into staging_dir."""
    checked_utc = utc_now_iso()
    record = _base_record(source, checked_utc)
    url = source["exact_url_or_api_query"]

    try:
        payload, http_status, headers, retrieved_utc = fetch_bytes(url)
    except urllib.error.HTTPError as exc:
        record["status"] = "failed"
        record["http_status"] = int(exc.code)
        record["error"] = f"HTTP {exc.code}: {exc.reason}"
        return record
    except Exception as exc:
        record["status"] = "failed"
        record["error"] = f"{type(exc).__name__}: {exc}"
        return record

    encoding = _detect_encoding(headers)
    digest = sha256_bytes(payload)
    validation = validate_payload(source, payload, encoding=encoding)

    record["http_status"] = http_status
    record["retrieved_utc"] = retrieved_utc
    record["sha256"] = digest
    record["bytes"] = len(payload)
    record["record_count"] = validation["record_count"]
    record["generated_ms"] = validation["generated_ms"]
    record["assertions"] = validation["assertions"]

    if not validation["passed"]:
        record["status"] = "failed"
        record["error"] = validation["error"]
        return record

    staging_dir.mkdir(parents=True, exist_ok=True)
    ext = _file_extension(source["response_format"])
    filename = f"{source['source_id']}.{ext}"
    staged_file = staging_dir / filename
    staged_file.write_bytes(payload)

    # Re-read staged file from disk and verify checksum matches downloaded bytes.
    disk_sha, disk_bytes = sha256_file(staged_file)
    if disk_sha != digest or disk_bytes != len(payload):
        staged_file.unlink(missing_ok=True)
        record["status"] = "failed"
        record["error"] = "Disk checksum mismatch immediately after staging write."
        return record

    record["status"] = "verified"
    record["local_path"] = f"verified/{staging_dir.name}/{filename}"
    record["error"] = None
    return record


def _verify_reference_source(source: dict[str, Any], *, evidence_dir: Path) -> dict[str, Any]:
    """Fetch and validate a reference/license/doc source; retain metadata evidence only."""
    checked_utc = utc_now_iso()
    record = _base_record(source, checked_utc)
    url = source["exact_url_or_api_query"]

    try:
        payload, http_status, headers, retrieved_utc = fetch_bytes(url)
    except urllib.error.HTTPError as exc:
        record["status"] = "failed"
        record["http_status"] = int(exc.code)
        record["error"] = f"HTTP {exc.code}: {exc.reason}"
        return record
    except Exception as exc:
        record["status"] = "failed"
        record["error"] = f"{type(exc).__name__}: {exc}"
        return record

    encoding = _detect_encoding(headers)
    digest = sha256_bytes(payload)
    validation = validate_payload(source, payload, encoding=encoding)

    record["http_status"] = http_status
    record["retrieved_utc"] = retrieved_utc
    record["sha256"] = digest
    record["bytes"] = len(payload)
    record["record_count"] = None
    record["generated_ms"] = None
    record["assertions"] = validation["assertions"]
    record["status"] = "verified" if validation["passed"] else "failed"
    record["error"] = validation["error"]

    # Persist lightweight evidence record (never mirror copyrighted PDFs/pages).
    src_evidence_dir = evidence_dir / source["source_id"]
    src_evidence_dir.mkdir(parents=True, exist_ok=True)
    evidence_file = src_evidence_dir / f"{digest}.json"
    evidence_payload = {
        "source_id": source["source_id"],
        "title": source["title"],
        "publisher": source["publisher"],
        "exact_url_or_api_query": url,
        "license": source["license"],
        "response_format": source["response_format"],
        "verification_method": source["verification_method"],
        "http_status": http_status,
        "content_type": headers.get("content-type"),
        "retrieved_utc": retrieved_utc,
        "checked_utc": checked_utc,
        "sha256": digest,
        "bytes": len(payload),
        "assertions": validation["assertions"],
        "status": record["status"],
        "error": record["error"],
    }
    evidence_file.write_text(
        json.dumps(evidence_payload, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    record["evidence_path"] = f"evidence/{source['source_id']}/{digest}.json"
    return record


def verify_references(
    registry: dict[str, dict[str, Any]],
    *,
    evidence_dir: Path,
) -> list[dict[str, Any]]:
    """Verify all non-data reference sources (SRC-05..SRC-28) independently."""
    results: list[dict[str, Any]] = []
    for source_id in sorted(registry.keys()):
        if source_id in DATA_SOURCE_IDS:
            continue
        results.append(_verify_reference_source(registry[source_id], evidence_dir=evidence_dir))
    return results


def build_manifest(
    *,
    snapshot_id: str,
    records: list[dict[str, Any]],
    previous_snapshot_id: str | None,
) -> dict[str, Any]:
    """Assemble a schema-compliant provenance manifest dict."""
    ordered = sorted(records, key=lambda r: r["source_id"])
    return {
        "schema_version": "1.0",
        "snapshot_id": snapshot_id,
        "created_utc": utc_now_iso(),
        "previous_snapshot_id": previous_snapshot_id,
        "sources": ordered,
    }


def publish_snapshot(
    staging_dir: Path,
    data_dir: Path,
    manifest: dict[str, Any],
) -> Path:
    """Move verified staged files into data/verified/{snapshot_id} and swap manifest atomically."""
    snapshot_id = manifest["snapshot_id"]
    verified_root = data_dir / "verified"
    verified_root.mkdir(parents=True, exist_ok=True)
    target_dir = verified_root / snapshot_id

    if target_dir.exists():
        shutil.rmtree(target_dir)
    if staging_dir.exists():
        shutil.move(str(staging_dir), str(target_dir))
    else:
        target_dir.mkdir(parents=True, exist_ok=True)

    # Save an immutable copy of the manifest inside the snapshot folder as well.
    manifest_bytes = (
        json.dumps(manifest, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    ).encode("utf-8")
    (target_dir / "manifest.json").write_bytes(manifest_bytes)

    # Atomic replace of the active provenance manifest.
    active_manifest = data_dir / "provenance_manifest.json"
    fd, tmp_name = tempfile.mkstemp(prefix=".manifest-", suffix=".tmp", dir=str(data_dir))
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(manifest_bytes)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, active_manifest)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise

    return active_manifest


def _previous_records_by_id(data_dir: Path) -> tuple[str | None, dict[str, dict[str, Any]]]:
    try:
        prev = load_manifest(data_dir)
    except FileNotFoundError:
        return None, {}
    except Exception:
        return None, {}
    prev_id = prev.get("snapshot_id")
    by_id: dict[str, dict[str, Any]] = {}
    for entry in prev.get("sources", []):
        if isinstance(entry, dict) and isinstance(entry.get("source_id"), str):
            by_id[entry["source_id"]] = entry
    return prev_id, by_id


def refresh_sources(
    *,
    root: Path,
    force: bool = False,
    verify_docs: bool = False,
) -> dict[str, Any]:
    """Refresh registered data sources (and optionally docs) and publish a verified snapshot."""
    registry_path = root / "config" / "sources.json"
    registry = load_registry(registry_path)
    data_dir = root / "data"
    evidence_dir = data_dir / "evidence"
    data_dir.mkdir(parents=True, exist_ok=True)
    evidence_dir.mkdir(parents=True, exist_ok=True)

    previous_snapshot_id, prev_by_id = _previous_records_by_id(data_dir)

    seed = f"{utc_now_iso()}:{os.getpid()}:{force}:{verify_docs}".encode("utf-8")
    snapshot_id = _make_snapshot_id(seed)
    staging_root = data_dir / ".staging"
    staging_root.mkdir(parents=True, exist_ok=True)
    staging_dir = staging_root / snapshot_id
    staging_dir.mkdir(parents=True, exist_ok=True)

    records_by_id: dict[str, dict[str, Any]] = {}

    try:
        # 1. Verify production data sources (SRC-01..SRC-04).
        for sid in sorted(DATA_SOURCE_IDS):
            if sid not in registry:
                continue
            records_by_id[sid] = verify_source(registry[sid], staging_dir=staging_dir)

        # Protect active valid SRC-01 from being overwritten by a failed download.
        src01 = records_by_id.get("SRC-01")
        prev_src01 = prev_by_id.get("SRC-01")
        if (
            src01 is not None
            and src01["status"] == "failed"
            and prev_src01 is not None
            and prev_src01.get("status") in ("verified", "cached")
        ):
            record_failed_refresh(
                data_dir,
                reason="SRC-01 refresh failed; retaining previous verified snapshot.",
                details={
                    "http_status": src01.get("http_status"),
                    "error": src01.get("error"),
                    "previous_snapshot_id": previous_snapshot_id,
                },
            )
            shutil.rmtree(staging_dir, ignore_errors=True)
            return load_manifest(data_dir)

        # 2. Verify reference/license/documentation sources (SRC-05..SRC-28).
        if verify_docs:
            ref_records = verify_references(registry, evidence_dir=evidence_dir)
            for rec in ref_records:
                records_by_id[rec["source_id"]] = rec
        else:
            now_iso = utc_now_iso()
            for sid in sorted(registry.keys()):
                if sid in DATA_SOURCE_IDS:
                    continue
                prev = prev_by_id.get(sid)
                if prev is not None and prev.get("status") in ("verified", "cached"):
                    cached = dict(prev)
                    cached["status"] = "cached"
                    cached["checked_utc"] = now_iso
                    records_by_id[sid] = cached
                else:
                    records_by_id[sid] = _base_record(registry[sid], now_iso)

        manifest = build_manifest(
            snapshot_id=snapshot_id,
            records=list(records_by_id.values()),
            previous_snapshot_id=previous_snapshot_id,
        )

        # Rewrite staged data source local_path relative to verified/{snapshot_id}/ (already matches).
        publish_snapshot(staging_dir, data_dir, manifest)

        # Post-publish verification against disk.
        validation_errors = validate_manifest(
            manifest, registry=registry, data_dir=data_dir, verify_files=True
        )
        if validation_errors:
            record_failed_refresh(
                data_dir,
                reason="Post-publish manifest validation reported errors.",
                details={"snapshot_id": snapshot_id, "errors": validation_errors},
            )

        return manifest
    finally:
        if staging_dir.exists():
            shutil.rmtree(staging_dir, ignore_errors=True)
        # Clean empty .staging directory if unused.
        try:
            if staging_root.exists() and not any(staging_root.iterdir()):
                staging_root.rmdir()
        except OSError:
            pass


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Fetch and verify TELLURIC registered sources."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=_PROJECT_ROOT,
        help="Path to the telluric project root directory.",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Force re-fetching data sources.",
    )
    parser.add_argument(
        "--verify-docs",
        action="store_true",
        help="Verify all reference, license, and documentation sources (SRC-05..SRC-28).",
    )
    args = parser.parse_args()

    manifest = refresh_sources(
        root=args.root.resolve(),
        force=args.force,
        verify_docs=args.verify_docs,
    )

    sources = manifest.get("sources", [])
    verified = sum(1 for s in sources if s.get("status") == "verified")
    cached = sum(1 for s in sources if s.get("status") == "cached")
    failed = sum(1 for s in sources if s.get("status") == "failed")
    pending = sum(1 for s in sources if s.get("status") == "pending")

    print(
        f"Snapshot: {manifest['snapshot_id']} | "
        f"verified={verified} cached={cached} failed={failed} pending={pending} "
        f"(total={len(sources)})"
    )
    for src in sources:
        status = src["status"].upper()
        http = src["http_status"]
        sha = (src["sha256"] or "-")[:12]
        b = src["bytes"] if src["bytes"] is not None else "-"
        rec = src["record_count"] if src["record_count"] is not None else "-"
        err = f" | error={src['error']}" if src.get("error") else ""
        print(
            f"  {src['source_id']} {status:<8} http={str(http):<4} "
            f"bytes={str(b):<8} records={str(rec):<5} sha256={sha}{err}"
        )

    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
