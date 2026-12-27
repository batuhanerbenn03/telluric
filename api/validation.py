"""Strict request validation for TELLURIC HTTP API (§5.9 & §5.11)."""

from __future__ import annotations

import math
import re
from typing import Any
from urllib.parse import urlparse

from core.errors import (
    ForbiddenRequestError,
    InvalidJSONError,
    InvalidParameterError,
    PayloadTooLargeError,
    UnsupportedMediaTypeError,
)
from core.models import ApertureConfig, ClusterConfig, OrbitConfig, ReplayMode, WeightMode
from core.serialization import loads_strict

_SNAPSHOT_ID_RE = re.compile(r"^[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$")
_SOURCE_ID_RE = re.compile(r"^SRC-[0-9]{2}$")
_HEX64_RE = re.compile(r"^[a-f0-9]{64}$")

PARAMETER_BOUNDS: dict[str, dict[str, Any]] = {
    "strata": {
        "eps_km": {"min": 10.0, "max": 500.0, "step": 10.0, "type": "number"},
        "eps_hours": {"min": 1.0, "max": 168.0, "step": 1.0, "type": "number"},
        "min_samples": {"min": 2, "max": 20, "step": 1, "type": "integer"},
        "min_mag": {"min": 4.5, "max": 7.5, "step": 0.1, "type": "number"},
    },
    "orbit": {
        "weights": {"enum": ["event", "group"]},
        "replay": {"enum": ["origin", "revision_filtered"]},
        "include_grid": {"type": "boolean"},
    },
    "aperture": {
        "budget": {"min": 1, "max": 30, "step": 1, "type": "integer"},
        "radius_km": {"min": 50.0, "max": 1000.0, "step": 25.0, "type": "number"},
        "target_mode": {"enum": ["event", "group"]},
        "weights": {"enum": ["event", "group"]},
        "replay": {"enum": ["origin", "revision_filtered"]},
    },
}


def validate_host_header(host_header: str | None, bound_host: str, bound_port: int) -> None:
    """Validate Host header against the bound loopback address."""
    if not host_header:
        raise ForbiddenRequestError("Host başlığı eksik.")
    host_value = host_header.strip().lower()
    allowed = {
        f"{bound_host.lower()}:{bound_port}",
        bound_host.lower(),
        f"localhost:{bound_port}",
        "localhost",
        f"127.0.0.1:{bound_port}",
        "127.0.0.1",
    }
    if host_value not in allowed:
        raise ForbiddenRequestError(
            "Geçersiz Host başlığı; yalnızca yerel bağlantı kabul edilir.",
            details={"host": host_header},
        )


def validate_origin_header(origin_header: str | None, bound_host: str, bound_port: int) -> None:
    """Reject nonlocal browser origins on state-changing requests (§5.11)."""
    if origin_header is None or origin_header.strip() == "":
        return
    if origin_header.strip().lower() == "null":
        raise ForbiddenRequestError("Boş/null Origin başlığı reddedildi.")
    parsed = urlparse(origin_header.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ForbiddenRequestError(
            "Geçersiz Origin başlığı.",
            details={"origin": origin_header},
        )
    hostname = parsed.hostname.lower()
    port = parsed.port
    if hostname not in {"127.0.0.1", "localhost", bound_host.lower()}:
        raise ForbiddenRequestError(
            "Yerel olmayan Origin başlığı reddedildi.",
            details={"origin": origin_header},
        )
    if port is not None and port != bound_port:
        raise ForbiddenRequestError(
            "Origin portu sunucu portuyla eşleşmiyor.",
            details={"origin": origin_header, "expected_port": bound_port},
        )


def validate_json_content_type(content_type: str | None) -> None:
    """Accept only application/json for API POST bodies."""
    if not content_type:
        raise UnsupportedMediaTypeError(
            "Content-Type başlığı application/json olmalıdır.",
        )
    media_type = content_type.split(";", 1)[0].strip().lower()
    if media_type != "application/json":
        raise UnsupportedMediaTypeError(
            "Yalnızca application/json içerik türü kabul edilir.",
            details={"content_type": content_type},
        )


def parse_json_body(raw: bytes, *, max_bytes: int, allow_empty: bool = False) -> dict[str, Any]:
    """Parse bounded strict JSON object body."""
    if len(raw) > max_bytes:
        raise PayloadTooLargeError(
            "İstek gövdesi izin verilen sınırı aşıyor.",
            details={"bytes": len(raw), "max_bytes": max_bytes},
        )
    if not raw or not raw.strip():
        if allow_empty:
            return {}
        raise InvalidJSONError("İstek gövdesi boş olamaz.")
    try:
        parsed = loads_strict(raw)
    except Exception as exc:
        raise InvalidJSONError(
            "Geçersiz JSON gövdesi.",
            details={"reason": str(exc)},
        ) from exc
    if not isinstance(parsed, dict):
        raise InvalidJSONError("JSON gövdesi bir nesne olmalıdır.")
    return parsed


def _reject_unknown_keys(data: dict[str, Any], allowed: set[str], context: str) -> None:
    unknown = sorted(set(data.keys()) - allowed)
    if unknown:
        raise InvalidParameterError(
            f"Bilinmeyen parametre(ler): {', '.join(unknown)}",
            details={"context": context, "unknown_keys": unknown},
        )


def _as_finite_float(value: Any, name: str, minimum: float, maximum: float) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise InvalidParameterError(
            f"'{name}' sayısal bir değer olmalıdır.",
            details={"parameter": name, "value": value},
        )
    fval = float(value)
    if not math.isfinite(fval):
        raise InvalidParameterError(
            f"'{name}' sonlu bir sayı olmalıdır.",
            details={"parameter": name},
        )
    if fval < minimum or fval > maximum:
        raise InvalidParameterError(
            f"'{name}' değeri [{minimum}, {maximum}] aralığında olmalıdır.",
            details={"parameter": name, "value": fval, "min": minimum, "max": maximum},
        )
    return fval


def _as_int(value: Any, name: str, minimum: int, maximum: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int):
        raise InvalidParameterError(
            f"'{name}' tam sayı olmalıdır.",
            details={"parameter": name, "value": value},
        )
    if value < minimum or value > maximum:
        raise InvalidParameterError(
            f"'{name}' değeri [{minimum}, {maximum}] aralığında olmalıdır.",
            details={"parameter": name, "value": value, "min": minimum, "max": maximum},
        )
    return value


def _as_bool(value: Any, name: str) -> bool:
    if not isinstance(value, bool):
        raise InvalidParameterError(
            f"'{name}' mantıksal (boolean) değer olmalıdır.",
            details={"parameter": name, "value": value},
        )
    return value


def _as_enum(value: Any, name: str, choices: tuple[str, ...]) -> str:
    if not isinstance(value, str) or value not in choices:
        raise InvalidParameterError(
            f"'{name}' değeri şunlardan biri olmalıdır: {', '.join(choices)}.",
            details={"parameter": name, "value": value, "allowed": list(choices)},
        )
    return value


def validate_snapshot_id(value: Any) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str) or not _SNAPSHOT_ID_RE.match(value):
        raise InvalidParameterError(
            "Geçersiz snapshot_id biçimi.",
            details={"snapshot_id": value},
        )
    return value


def validate_source_id(source_id: str) -> str:
    if not _SOURCE_ID_RE.match(source_id):
        raise InvalidParameterError(
            "Geçersiz source_id biçimi.",
            details={"source_id": source_id},
        )
    return source_id


def validate_hex_experiment_id(value: Any) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str) or not _HEX64_RE.match(value):
        raise InvalidParameterError(
            "Geçersiz orbit_experiment_id biçimi.",
            details={"orbit_experiment_id": value},
        )
    return value


def validate_cluster_dict(data: dict[str, Any], defaults: dict[str, Any]) -> ClusterConfig:
    strata_def = defaults.get("strata", {})
    allowed = {"eps_km", "eps_hours", "min_samples", "min_mag"}
    _reject_unknown_keys(data, allowed, "cluster")

    eps_km = _as_finite_float(data.get("eps_km", strata_def.get("eps_km", 100.0)), "eps_km", 10.0, 500.0)
    eps_hours = _as_finite_float(
        data.get("eps_hours", strata_def.get("eps_hours", 48.0)), "eps_hours", 1.0, 168.0
    )
    min_samples = _as_int(
        data.get("min_samples", strata_def.get("min_samples", 4)), "min_samples", 2, 20
    )
    min_mag = _as_finite_float(
        data.get("min_mag", strata_def.get("min_mag", 4.5)), "min_mag", 4.5, 7.5
    )
    return ClusterConfig(
        eps_km=eps_km,
        eps_hours=eps_hours,
        min_samples=min_samples,
        min_mag=min_mag,
    )


def validate_strata_request(body: dict[str, Any], defaults: dict[str, Any]) -> tuple[str | None, ClusterConfig]:
    allowed = {"snapshot_id", "eps_km", "eps_hours", "min_samples", "min_mag"}
    _reject_unknown_keys(body, allowed, "strata")
    snapshot_id = validate_snapshot_id(body.get("snapshot_id"))
    cluster_fields = {k: v for k, v in body.items() if k != "snapshot_id"}
    cluster = validate_cluster_dict(cluster_fields, defaults)
    return snapshot_id, cluster


def validate_orbit_request(
    body: dict[str, Any], defaults: dict[str, Any]
) -> tuple[str | None, OrbitConfig, bool]:
    orbit_def = defaults.get("orbit", {})
    allowed = {"snapshot_id", "weights", "replay", "cluster", "include_grid"}
    _reject_unknown_keys(body, allowed, "orbit")

    snapshot_id = validate_snapshot_id(body.get("snapshot_id"))
    weights: WeightMode = _as_enum(
        body.get("weights", orbit_def.get("weights", "group")), "weights", ("event", "group")
    )  # type: ignore[assignment]
    replay: ReplayMode = _as_enum(
        body.get("replay", orbit_def.get("replay", "origin")), "replay", ("origin", "revision_filtered")
    )  # type: ignore[assignment]
    raw_cluster = body.get("cluster", {})
    if not isinstance(raw_cluster, dict):
        raise InvalidParameterError("'cluster' bir nesne olmalıdır.")
    cluster = validate_cluster_dict(raw_cluster, defaults)
    include_grid = _as_bool(body.get("include_grid", True), "include_grid")
    return snapshot_id, OrbitConfig(weights=weights, replay=replay, cluster=cluster), include_grid


def validate_aperture_request(
    body: dict[str, Any], defaults: dict[str, Any]
) -> tuple[str | None, str | None, OrbitConfig, ApertureConfig]:
    orbit_def = defaults.get("orbit", {})
    ap_def = defaults.get("aperture", {})
    allowed = {
        "snapshot_id",
        "orbit_experiment_id",
        "weights",
        "replay",
        "cluster",
        "budget",
        "radius_km",
        "target_mode",
    }
    _reject_unknown_keys(body, allowed, "aperture")

    snapshot_id = validate_snapshot_id(body.get("snapshot_id"))
    orbit_experiment_id = validate_hex_experiment_id(body.get("orbit_experiment_id"))
    weights: WeightMode = _as_enum(
        body.get("weights", orbit_def.get("weights", "group")), "weights", ("event", "group")
    )  # type: ignore[assignment]
    replay: ReplayMode = _as_enum(
        body.get("replay", orbit_def.get("replay", "origin")), "replay", ("origin", "revision_filtered")
    )  # type: ignore[assignment]
    raw_cluster = body.get("cluster", {})
    if not isinstance(raw_cluster, dict):
        raise InvalidParameterError("'cluster' bir nesne olmalıdır.")
    cluster = validate_cluster_dict(raw_cluster, defaults)

    budget = _as_int(body.get("budget", ap_def.get("budget", 8)), "budget", 1, 30)
    radius_km = _as_finite_float(
        body.get("radius_km", ap_def.get("radius_km", 250.0)), "radius_km", 50.0, 1000.0
    )
    target_mode: WeightMode = _as_enum(
        body.get("target_mode", ap_def.get("target_mode", "group")), "target_mode", ("event", "group")
    )  # type: ignore[assignment]

    return (
        snapshot_id,
        orbit_experiment_id,
        OrbitConfig(weights=weights, replay=replay, cluster=cluster),
        ApertureConfig(budget=budget, radius_km=radius_km, target_mode=target_mode),
    )


def validate_refresh_request(body: dict[str, Any]) -> tuple[bool, bool]:
    allowed = {"force", "verify_docs"}
    _reject_unknown_keys(body, allowed, "refresh")
    force = _as_bool(body.get("force", False), "force")
    verify_docs = _as_bool(body.get("verify_docs", False), "verify_docs")
    return force, verify_docs
