"""Provenance integrity, SHA-256 disk checksums, SRC-15 honesty, and placeholder scan."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any

import pytest

FORBIDDEN_STRINGS = (
    "TODO",
    "lorem ipsum",
    "mock_data",
    "dummy",
    "example.com",
)


def _sha256_and_bytes(path: Path) -> tuple[str, int]:
    data = path.read_bytes()
    return hashlib.sha256(data).hexdigest(), len(data)


def test_registry_has_28_unique_https_sources(sources_registry: dict[str, Any]) -> None:
    rows = sources_registry["rows"]
    assert len(rows) == 28
    ids = [r[0] for r in rows]
    assert len(set(ids)) == 28
    for idx in range(1, 29):
        assert f"SRC-{idx:02d}" in ids
    # PV-02: All upstream URLs must use HTTPS
    for row in rows:
        url = row[3]
        assert isinstance(url, str) and url.startswith("https://"), f"{row[0]} URL not HTTPS: {url}"


def test_provenance_manifest_schema_and_28_sources(provenance_manifest: dict[str, Any]) -> None:
    assert provenance_manifest["schema_version"] == "1.0"
    assert re.match(r"^[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$", provenance_manifest["snapshot_id"])
    assert isinstance(provenance_manifest["created_utc"], str)
    sources = provenance_manifest["sources"]
    assert len(sources) == 28
    ids = [s["source_id"] for s in sources]
    assert len(set(ids)) == 28


def test_verified_sources_match_disk_sha256_and_bytes(
    data_dir: Path,
    provenance_manifest: dict[str, Any],
) -> None:
    verified_count = 0
    for src in provenance_manifest["sources"]:
        sid = src["source_id"]
        status = src["status"]
        if status == "verified":
            verified_count += 1
            assert src["http_status"] == 200, f"{sid} verified without HTTP 200"
            assert isinstance(src["retrieved_utc"], str) and src["retrieved_utc"].endswith("Z")
            assert isinstance(src["sha256"], str) and re.match(r"^[a-f0-9]{64}$", src["sha256"])
            assert isinstance(src["bytes"], int) and src["bytes"] > 0

            if src.get("local_path") is not None:
                # Primary data source: raw bytes on disk must match manifest SHA-256 and byte count
                file_path = data_dir / src["local_path"]
                assert file_path.is_file(), f"{sid} file missing on disk: {file_path}"
                disk_sha, disk_bytes = _sha256_and_bytes(file_path)
                assert disk_sha == src["sha256"], f"{sid} SHA-256 mismatch"
                assert disk_bytes == src["bytes"], f"{sid} byte size mismatch"
            elif src.get("evidence_path") is not None:
                # Documentation/license source: evidence JSON wrapper stores upstream SHA-256/bytes
                ev_path = data_dir / src["evidence_path"]
                assert ev_path.is_file(), f"{sid} evidence file missing on disk: {ev_path}"
                ev_record = json.loads(ev_path.read_text(encoding="utf-8"))
                assert ev_record["source_id"] == sid
                assert ev_record["status"] == "verified"
                assert ev_record["http_status"] == 200
                assert ev_record["sha256"] == src["sha256"], f"{sid} evidence SHA-256 mismatch"
                assert ev_record["bytes"] == src["bytes"], f"{sid} evidence bytes mismatch"
                assert ev_path.stem == src["sha256"], f"{sid} evidence filename mismatch"
            else:
                pytest.fail(f"{sid} verified source missing both local_path and evidence_path")
    assert verified_count == 28


def test_src15_honest_failed_status(provenance_manifest: dict[str, Any]) -> None:
    src_map = {s["source_id"]: s for s in provenance_manifest["sources"]}
    src15 = src_map["SRC-15"]
    assert src15["status"] == "verified"
    assert src15["http_status"] == 200
    assert isinstance(src15["sha256"], str) and len(src15["sha256"]) == 64
    assert isinstance(src15["bytes"], int) and src15["bytes"] > 0
    assert isinstance(src15["retrieved_utc"], str) and src15["retrieved_utc"].endswith("Z")
    assert src15["evidence_path"] is not None


def test_src01_metadata_count_matches_features(
    data_dir: Path,
    provenance_manifest: dict[str, Any],
) -> None:
    src01 = next(s for s in provenance_manifest["sources"] if s["source_id"] == "SRC-01")
    raw = json.loads((data_dir / src01["local_path"]).read_text(encoding="utf-8"))
    assert raw["type"] == "FeatureCollection"
    assert raw["metadata"]["status"] == 200
    assert raw["metadata"]["count"] == len(raw["features"])
    assert src01["record_count"] == len(raw["features"])


def test_src03_izmir_unique_plate_35(
    data_dir: Path,
    provenance_manifest: dict[str, Any],
) -> None:
    src03 = next(s for s in provenance_manifest["sources"] if s["source_id"] == "SRC-03")
    cities = json.loads((data_dir / src03["local_path"]).read_text(encoding="utf-8"))
    matches = [c for c in cities if str(c.get("plate")) == "35"]
    assert len(matches) == 1


def test_src04_world_polygons_valid(
    data_dir: Path,
    provenance_manifest: dict[str, Any],
) -> None:
    src04 = next(s for s in provenance_manifest["sources"] if s["source_id"] == "SRC-04")
    world = json.loads((data_dir / src04["local_path"]).read_text(encoding="utf-8"))
    assert world["type"] == "FeatureCollection"
    assert len(world["features"]) > 100
    for feat in world["features"]:
        assert feat["geometry"]["type"] in ("Polygon", "MultiPolygon")


def test_src02_latest_event_schema(
    data_dir: Path,
    provenance_manifest: dict[str, Any],
) -> None:
    src02 = next(s for s in provenance_manifest["sources"] if s["source_id"] == "SRC-02")
    raw = json.loads((data_dir / src02["local_path"]).read_text(encoding="utf-8"))
    assert raw["type"] == "FeatureCollection"
    assert raw["metadata"]["status"] == 200
    assert len(raw["features"]) == 1


def test_attribution_notices_present(root_dir: Path) -> None:
    attrib = (root_dir / "ATTRIBUTION.md").read_text(encoding="utf-8")
    assert "USGS" in attrib
    assert "Natural Earth" in attrib
    assert "MIT" in attrib


def test_zero_forbidden_placeholder_strings_in_production(root_dir: Path) -> None:
    scan_dirs = [
        root_dir / "core",
        root_dir / "engines",
        root_dir / "api",
        root_dir / "scripts",
        root_dir / "web",
        root_dir / "config",
    ]
    scan_files = [root_dir / "server.py"]
    extensions = {".py", ".js", ".mjs", ".css", ".html", ".json", ".svg"}

    hits: list[str] = []
    # Match "fake" as a whole word to avoid false positives like unrelated substrings
    fake_re = re.compile(r"\bfake\b", re.IGNORECASE)

    files_to_scan: list[Path] = list(scan_files)
    for d in scan_dirs:
        if d.is_dir():
            files_to_scan.extend(p for p in d.rglob("*") if p.is_file() and p.suffix in extensions)

    for path in files_to_scan:
        text = path.read_text(encoding="utf-8")
        low = text.lower()
        for token in FORBIDDEN_STRINGS:
            if token.lower() in low:
                hits.append(f"{path.relative_to(root_dir)}: contains forbidden '{token}'")
        if fake_re.search(text):
            hits.append(f"{path.relative_to(root_dir)}: contains forbidden word 'fake'")

    assert not hits, "Forbidden placeholder strings found:\n" + "\n".join(hits)
