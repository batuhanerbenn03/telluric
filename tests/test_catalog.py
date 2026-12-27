"""Catalog parsing, schema checks, İzmir focus lookup, and isolation tests."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest

from core.catalog import filter_events, load_catalog, load_focus_city, nearest_event, parse_usgs_catalog
from core.models import Catalog
from tests.conftest import make_test_event


def _minimal_raw_catalog(features: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "type": "FeatureCollection",
        "metadata": {
            "generated": 1798269888000,
            "status": 200,
            "count": len(features),
        },
        "features": features,
    }


def _valid_feature(
    event_id: str = "test_ev_1",
    *,
    lon: float = 27.1428,
    lat: float = 38.4237,
    depth: float = -2.5,
    mag: float = 4.7,
    mag_type: str = "mwr",
    event_type: str = "earthquake",
    time_ms: int = 1798000000000,
    updated_ms: int = 1798000100000,
) -> dict[str, Any]:
    return {
        "type": "Feature",
        "id": event_id,
        "properties": {
            "mag": mag,
            "place": "Test Region",
            "time": time_ms,
            "updated": updated_ms,
            "magType": mag_type,
            "type": event_type,
            "status": "reviewed",
            "net": "us",
            "url": "https://earthquake.usgs.gov/earthquakes/eventpage/test",
        },
        "geometry": {
            "type": "Point",
            "coordinates": [lon, lat, depth],
        },
    }


def test_parse_preserves_negative_depth_and_mag_type() -> None:
    raw = _minimal_raw_catalog([_valid_feature("ev1", depth=-3.25, mag_type="mww")])
    cat = parse_usgs_catalog(raw, snapshot_id="test-snap")
    assert len(cat.events) == 1
    ev = cat.events[0]
    assert ev.depth_km == -3.25
    assert ev.mag_type == "mww"
    assert ev.source_id == "SRC-01"


def test_parse_excludes_non_earthquake_and_null_mag() -> None:
    raw = _minimal_raw_catalog(
        [
            _valid_feature("eq1", event_type="earthquake", mag=4.8),
            _valid_feature("exp1", event_type="explosion", mag=4.6),
            _valid_feature("nomag", event_type="earthquake", mag=None),  # type: ignore[arg-type]
        ]
    )
    cat = parse_usgs_catalog(raw, snapshot_id="test-snap")
    assert cat.raw_count == 3
    assert cat.excluded_count == 2
    assert len(cat.events) == 1
    assert cat.events[0].id == "eq1"


def test_parse_rejects_duplicate_ids_and_invalid_coords() -> None:
    dup = _minimal_raw_catalog([_valid_feature("dup"), _valid_feature("dup")])
    with pytest.raises(ValueError, match="Duplicate"):
        parse_usgs_catalog(dup, snapshot_id="test-snap")

    bad_lon = _minimal_raw_catalog([_valid_feature("b1", lon=181.0)])
    with pytest.raises(ValueError, match="longitude"):
        parse_usgs_catalog(bad_lon, snapshot_id="test-snap")

    bad_lat = _minimal_raw_catalog([_valid_feature("b2", lat=-91.0)])
    with pytest.raises(ValueError, match="latitude"):
        parse_usgs_catalog(bad_lat, snapshot_id="test-snap")

    bad_status = _minimal_raw_catalog([_valid_feature("s1")])
    bad_status["metadata"]["status"] = 500
    with pytest.raises(ValueError, match="status"):
        parse_usgs_catalog(bad_status, snapshot_id="test-snap")


def test_filter_events_half_open_interval_and_min_mag() -> None:
    events = (
        make_test_event("a", lat=0.0, lon=0.0, time_ms=100, mag=4.5),
        make_test_event("b", lat=0.0, lon=0.0, time_ms=200, mag=5.0),
        make_test_event("c", lat=0.0, lon=0.0, time_ms=300, mag=6.0),
        make_test_event("d", lat=0.0, lon=0.0, time_ms=200, mag=4.2),
    )
    cat = Catalog(snapshot_id="s", generated_ms=400, events=events, raw_count=4, excluded_count=0)
    filtered = filter_events(cat, start_ms=100, end_ms=300, min_mag=4.5)
    assert [e.id for e in filtered] == ["a", "b"]


def test_live_catalog_integrity(live_catalog: Catalog) -> None:
    assert len(live_catalog.events) > 100
    assert live_catalog.raw_count >= len(live_catalog.events)
    ids = [e.id for e in live_catalog.events]
    assert len(ids) == len(set(ids))
    # Sorted ascending by (time_ms, id)
    keys = [(e.time_ms, e.id) for e in live_catalog.events]
    assert keys == sorted(keys)
    # SRC-02 isolated: every catalog event has source_id == "SRC-01"
    assert all(e.source_id == "SRC-01" for e in live_catalog.events)
    # All coordinates valid and finite
    assert all(-90.0 <= e.lat <= 90.0 and -180.0 <= e.lon <= 180.0 for e in live_catalog.events)


def test_focus_city_izmir_plate_35(focus_city: dict[str, Any], live_catalog: Catalog) -> None:
    assert focus_city["plate"] == "35"
    assert "izmir" in focus_city["name"].lower() or "İzmir".lower() in focus_city["name"].lower()
    assert focus_city["source_id"] == "SRC-03"
    assert 37.5 <= focus_city["lat"] <= 39.5
    assert 26.0 <= focus_city["lon"] <= 28.5

    nearest = nearest_event(live_catalog.events, lat=focus_city["lat"], lon=focus_city["lon"])
    assert nearest is not None
    ev, dist_km = nearest
    assert ev.id
    assert dist_km >= 0.0
    assert dist_km < 2000.0


def test_load_catalog_detects_corrupt_snapshot(tmp_path: Path, data_dir: Path, provenance_manifest: dict[str, Any]) -> None:
    # PV-15: corrupt local file must fail checksum verification
    fake_data = tmp_path / "data"
    snap_id = provenance_manifest["snapshot_id"]
    snap_dir = fake_data / "verified" / snap_id
    snap_dir.mkdir(parents=True)
    src01_path = snap_dir / "SRC-01.geojson"
    src01_path.write_text('{"type": "FeatureCollection", "metadata": {"status": 200, "generated": 0}, "features": []}', encoding="utf-8")

    manifest_copy = copy.deepcopy(provenance_manifest)
    (fake_data / "provenance_manifest.json").write_text(json.dumps(manifest_copy), encoding="utf-8")

    with pytest.raises(ValueError, match="checksum mismatch"):
        load_catalog(fake_data)
