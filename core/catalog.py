"""USGS catalog parsing, snapshot loading, filtering, and İzmir lookup."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from core.models import Catalog, Event
from core.provenance import load_manifest, resolve_data_path, sha256_file

EARTH_RADIUS_KM = 6371.0


def _is_finite_number(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(float(value))
    )


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _haversine_km_scalar(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute spherical epicentral distance in km using R = 6371.0 km."""
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    a = min(1.0, max(0.0, a))
    return 2.0 * EARTH_RADIUS_KM * math.asin(math.sqrt(a))


def parse_usgs_catalog(raw: dict[str, Any], *, snapshot_id: str) -> Catalog:
    """Parse a validated USGS GeoJSON FeatureCollection into a normalized Catalog.

    Validation rules per blueprint §3.4:
    - type == "FeatureCollection"
    - metadata.status == 200
    - metadata.generated is an integer timestamp (ms)
    - geometry.type == "Point" with 3 finite coordinates [lon, lat, depth_km]
    - lon in [-180, 180], lat in [-90, 90]
    - unique non-empty event IDs
    - integer time and updated timestamps
    - preserves original magType and negative depths
    - scientific catalog retains only properties.type == "earthquake" with finite mag
    """
    if not isinstance(raw, dict):
        raise ValueError("USGS catalog payload must be a JSON object.")
    if raw.get("type") != "FeatureCollection":
        raise ValueError(f"Expected FeatureCollection, got {raw.get('type')!r}.")

    metadata = raw.get("metadata")
    if not isinstance(metadata, dict):
        raise ValueError("Missing metadata object in USGS catalog.")
    if metadata.get("status") != 200:
        raise ValueError(f"Expected metadata.status == 200, got {metadata.get('status')!r}.")

    generated_ms = metadata.get("generated")
    if not _is_int(generated_ms):
        raise ValueError("metadata.generated must be an integer timestamp.")

    features = raw.get("features")
    if not isinstance(features, list):
        raise ValueError("features must be a list in USGS catalog.")

    raw_count = len(features)
    seen_ids: set[str] = set()
    events: list[Event] = []
    excluded_count = 0

    for idx, feat in enumerate(features):
        if not isinstance(feat, dict):
            raise ValueError(f"features[{idx}] is not an object.")
        if feat.get("type") != "Feature":
            raise ValueError(f"features[{idx}].type must be 'Feature'.")

        event_id = feat.get("id")
        if not isinstance(event_id, str) or not event_id.strip():
            raise ValueError(f"features[{idx}] has empty or missing id.")
        if event_id in seen_ids:
            raise ValueError(f"Duplicate event id in USGS catalog: {event_id}")
        seen_ids.add(event_id)

        geometry = feat.get("geometry")
        if not isinstance(geometry, dict) or geometry.get("type") != "Point":
            raise ValueError(f"Event {event_id}: geometry.type must be 'Point'.")
        coords = geometry.get("coordinates")
        if not isinstance(coords, list) or len(coords) < 3:
            raise ValueError(f"Event {event_id}: geometry.coordinates must have 3 elements.")
        lon_raw, lat_raw, depth_raw = coords[0], coords[1], coords[2]
        if not (
            _is_finite_number(lon_raw)
            and _is_finite_number(lat_raw)
            and _is_finite_number(depth_raw)
        ):
            raise ValueError(f"Event {event_id}: coordinates must be finite numbers.")
        lon = float(lon_raw)
        lat = float(lat_raw)
        depth_km = float(depth_raw)
        if not (-180.0 <= lon <= 180.0):
            raise ValueError(f"Event {event_id}: longitude out of range: {lon}")
        if not (-90.0 <= lat <= 90.0):
            raise ValueError(f"Event {event_id}: latitude out of range: {lat}")

        props = feat.get("properties")
        if not isinstance(props, dict):
            raise ValueError(f"Event {event_id}: missing properties object.")

        time_ms = props.get("time")
        updated_ms = props.get("updated")
        if not _is_int(time_ms) or not _is_int(updated_ms):
            raise ValueError(f"Event {event_id}: time and updated must be integers.")

        mag_raw = props.get("mag")
        event_type = props.get("type")

        if event_type != "earthquake" or not _is_finite_number(mag_raw):
            excluded_count += 1
            continue

        mag_type = props.get("magType")
        place = props.get("place")
        status = props.get("status")
        network = props.get("net")
        url = props.get("url")

        events.append(
            Event(
                id=event_id,
                time_ms=time_ms,
                updated_ms=updated_ms,
                lon=lon,
                lat=lat,
                depth_km=depth_km,
                mag=float(mag_raw),
                mag_type=str(mag_type) if mag_type is not None else None,
                place=str(place) if place is not None else None,
                status=str(status) if status is not None else None,
                network=str(network) if network is not None else None,
                url=str(url) if url is not None else None,
                source_id="SRC-01",
            )
        )

    events.sort(key=lambda e: (e.time_ms, e.id))
    return Catalog(
        snapshot_id=snapshot_id,
        generated_ms=generated_ms,
        events=tuple(events),
        raw_count=raw_count,
        excluded_count=excluded_count,
    )


def _find_manifest_source(manifest: dict[str, Any], source_id: str) -> dict[str, Any] | None:
    for entry in manifest.get("sources", []):
        if isinstance(entry, dict) and entry.get("source_id") == source_id:
            return entry
    return None


def load_catalog(data_dir: Path, snapshot_id: str | None = None) -> Catalog:
    """Load and checksum-verify SRC-01 from an immutable snapshot directory."""
    if snapshot_id is None:
        manifest = load_manifest(data_dir)
        active_snapshot_id = manifest["snapshot_id"]
        src = _find_manifest_source(manifest, "SRC-01")
        if src is None or src.get("status") not in ("verified", "cached"):
            raise FileNotFoundError("SRC-01 is not verified in active provenance manifest.")
        local_path = src.get("local_path")
        if not isinstance(local_path, str):
            raise FileNotFoundError("SRC-01 has no local_path in provenance manifest.")
        file_path = resolve_data_path(data_dir, local_path)
        if not file_path.is_file():
            raise FileNotFoundError(f"SRC-01 file missing on disk: {file_path}")
        disk_sha, disk_bytes = sha256_file(file_path)
        if disk_sha != src.get("sha256") or disk_bytes != src.get("bytes"):
            raise ValueError(
                f"SRC-01 checksum mismatch on disk "
                f"(expected={src.get('sha256')}, actual={disk_sha})."
            )
    else:
        active_snapshot_id = snapshot_id
        snap_dir = resolve_data_path(data_dir, f"verified/{snapshot_id}")
        snap_manifest_path = snap_dir / "manifest.json"
        file_path = snap_dir / "SRC-01.geojson"
        if not file_path.is_file():
            raise FileNotFoundError(f"SRC-01 not found in snapshot {snapshot_id}: {file_path}")
        if snap_manifest_path.is_file():
            snap_manifest = json.loads(snap_manifest_path.read_text(encoding="utf-8"))
            src = _find_manifest_source(snap_manifest, "SRC-01")
            if src is not None and src.get("sha256"):
                disk_sha, disk_bytes = sha256_file(file_path)
                if disk_sha != src.get("sha256") or disk_bytes != src.get("bytes"):
                    raise ValueError(
                        f"SRC-01 checksum mismatch in snapshot {snapshot_id}."
                    )

    raw = json.loads(file_path.read_text(encoding="utf-8"))
    return parse_usgs_catalog(raw, snapshot_id=active_snapshot_id)


def filter_events(
    catalog: Catalog,
    *,
    start_ms: int,
    end_ms: int,
    min_mag: float,
) -> tuple[Event, ...]:
    """Filter catalog events by [start_ms, end_ms) UTC interval and min_mag."""
    filtered = [
        event
        for event in catalog.events
        if start_ms <= event.time_ms < end_ms and event.mag >= min_mag
    ]
    filtered.sort(key=lambda e: (e.time_ms, e.id))
    return tuple(filtered)


def load_focus_city(data_dir: Path, plate: str = "35") -> dict[str, Any]:
    """Load the verified focus city record (default plate '35' / İzmir) from SRC-03."""
    manifest = load_manifest(data_dir)
    src = _find_manifest_source(manifest, "SRC-03")
    if src is None or src.get("status") not in ("verified", "cached"):
        raise FileNotFoundError("SRC-03 is not verified in active provenance manifest.")
    local_path = src.get("local_path")
    if not isinstance(local_path, str):
        raise FileNotFoundError("SRC-03 has no local_path in provenance manifest.")
    file_path = resolve_data_path(data_dir, local_path)
    if not file_path.is_file():
        raise FileNotFoundError(f"SRC-03 file missing on disk: {file_path}")
    disk_sha, disk_bytes = sha256_file(file_path)
    if disk_sha != src.get("sha256") or disk_bytes != src.get("bytes"):
        raise ValueError("SRC-03 checksum mismatch on disk.")

    cities = json.loads(file_path.read_text(encoding="utf-8"))
    if not isinstance(cities, list):
        raise ValueError("SRC-03 payload must be a JSON array.")
    matches = [c for c in cities if isinstance(c, dict) and str(c.get("plate")) == str(plate)]
    if len(matches) != 1:
        raise ValueError(f"Expected exactly one city for plate={plate!r}, found {len(matches)}.")

    row = matches[0]
    lat = float(row["latitude"])
    lon = float(row["longitude"])
    if not (math.isfinite(lat) and math.isfinite(lon) and -90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
        raise ValueError(f"Invalid coordinates for plate={plate!r}: lat={lat}, lon={lon}")

    return {
        "plate": str(row["plate"]),
        "name": str(row["name"]),
        "lat": lat,
        "lon": lon,
        "source_id": "SRC-03",
        "snapshot_id": manifest["snapshot_id"],
        "sha256": src["sha256"],
    }


def nearest_event(
    events: tuple[Event, ...],
    *,
    lat: float,
    lon: float,
) -> tuple[Event, float] | None:
    """Return (event, epicentral_distance_km) closest to (lat, lon), or None if empty."""
    if not events:
        return None
    best_event: Event | None = None
    best_dist = math.inf
    for event in events:
        dist = _haversine_km_scalar(lat, lon, event.lat, event.lon)
        if dist < best_dist or (
            dist == best_dist
            and best_event is not None
            and (event.time_ms, event.id) < (best_event.time_ms, best_event.id)
        ):
            best_dist = dist
            best_event = event
    if best_event is None:
        return None
    return best_event, best_dist
