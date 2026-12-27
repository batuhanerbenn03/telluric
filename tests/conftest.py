"""Shared pytest configuration and fixtures for TELLURIC QA suite.

Miniature synthetic fixtures in this module are strictly for isolated
mathematical unit tests under ``tests/`` and never appear in production
datasets or API outputs.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import pytest

TELLURIC_ROOT = Path(__file__).resolve().parent.parent
if str(TELLURIC_ROOT) not in sys.path:
    sys.path.insert(0, str(TELLURIC_ROOT))

from core.catalog import load_catalog, load_focus_city  # noqa: E402
from core.models import Catalog, Event  # noqa: E402

DAY_MS = 86_400_000
HOUR_MS = 3_600_000


@pytest.fixture(scope="session")
def root_dir() -> Path:
    return TELLURIC_ROOT


@pytest.fixture(scope="session")
def data_dir() -> Path:
    return TELLURIC_ROOT / "data"


@pytest.fixture(scope="session")
def config_dir() -> Path:
    return TELLURIC_ROOT / "config"


@pytest.fixture(scope="session")
def web_dir() -> Path:
    return TELLURIC_ROOT / "web"


@pytest.fixture(scope="session")
def sources_registry(config_dir: Path) -> dict[str, Any]:
    return json.loads((config_dir / "sources.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def registered_source_ids(sources_registry: dict[str, Any]) -> set[str]:
    return {row[0] for row in sources_registry["rows"]}


@pytest.fixture(scope="session")
def provenance_manifest(data_dir: Path) -> dict[str, Any]:
    return json.loads((data_dir / "provenance_manifest.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def defaults_config(config_dir: Path) -> dict[str, Any]:
    return json.loads((config_dir / "defaults.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="session")
def live_catalog(data_dir: Path) -> Catalog:
    """Load the real verified SRC-01 catalog snapshot from disk."""
    return load_catalog(data_dir)


@pytest.fixture(scope="session")
def focus_city(data_dir: Path) -> dict[str, Any]:
    """Load the real verified İzmir (plate '35') record from SRC-03."""
    return load_focus_city(data_dir, plate="35")


def make_test_event(
    event_id: str,
    *,
    lat: float,
    lon: float,
    time_ms: int,
    updated_ms: int | None = None,
    depth_km: float = 10.0,
    mag: float = 5.0,
    mag_type: str | None = "mb",
    place: str | None = "Synthetic math test event",
    status: str | None = "reviewed",
    network: str | None = "test",
    url: str | None = None,
) -> Event:
    """Create a clearly labeled miniature Event for mathematical unit tests."""
    return Event(
        id=event_id,
        time_ms=time_ms,
        updated_ms=time_ms if updated_ms is None else updated_ms,
        lon=lon,
        lat=lat,
        depth_km=depth_km,
        mag=mag,
        mag_type=mag_type,
        place=place,
        status=status,
        network=network,
        url=url,
        source_id="SRC-01",
    )
