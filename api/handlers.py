"""Route handlers and shared runtime state for TELLURIC API (§5.9)."""

from __future__ import annotations

import threading
import time
from pathlib import Path
from typing import Any

import numpy as np

from api.responses import build_success
from api.validation import (
    PARAMETER_BOUNDS,
    validate_aperture_request,
    validate_orbit_request,
    validate_refresh_request,
    validate_snapshot_id,
    validate_source_id,
    validate_strata_request,
)
from core.errors import (
    ChecksumMismatchError,
    InsufficientDataError,
    InvalidParameterError,
    NotFoundError,
    RefreshRunningError,
    ServerBusyError,
    SnapshotMismatchError,
    SourceUnavailableError,
    TelluricError,
)
from core.experiments import (
    export_experiment_events_csv,
    list_experiments,
    load_experiment,
    save_experiment,
    validate_experiment_id,
)
from core.models import Catalog, Event
from core.serialization import loads_strict, normalize_for_json, sha256_file, utc_now_iso


class AppContext:
    """Shared thread-safe runtime state for the TELLURIC HTTP server."""

    def __init__(self, root: Path, defaults: dict[str, Any]) -> None:
        self.root = root.resolve()
        self.data_dir = self.root / "data"
        self.config_dir = self.root / "config"
        self.web_dir = self.root / "web"
        self.defaults = defaults
        self.version: str = str(defaults.get("version", "1.0.0"))
        self.max_request_bytes: int = int(defaults.get("server", {}).get("max_request_bytes", 65536))
        self.started_utc: str = utc_now_iso()

        # Single refresh mutex (§5.11)
        self.refresh_lock = threading.Lock()
        self._refresh_state_lock = threading.Lock()
        self._refresh_running: bool = False
        self._last_refresh_result: dict[str, Any] | None = None
        self._last_refresh_error: str | None = None

        # Two-worker heavy compute semaphore (§5.11)
        self.compute_semaphore = threading.BoundedSemaphore(value=2)

    @property
    def is_refresh_running(self) -> bool:
        with self._refresh_state_lock:
            return self._refresh_running

    def _set_refresh_state(
        self,
        running: bool,
        *,
        result: dict[str, Any] | None = None,
        error: str | None = None,
    ) -> None:
        with self._refresh_state_lock:
            self._refresh_running = running
            if result is not None:
                self._last_refresh_result = result
            if error is not None:
                self._last_refresh_error = error
            elif not running and result is not None:
                self._last_refresh_error = None

    def get_refresh_status(self) -> dict[str, Any]:
        with self._refresh_state_lock:
            return {
                "running": self._refresh_running,
                "last_result": self._last_refresh_result,
                "last_error": self._last_refresh_error,
            }

    def start_background_refresh(self, *, force: bool = False, verify_docs: bool = False) -> bool:
        """Attempt to start one background source refresh. Returns False if already running."""
        if not self.refresh_lock.acquire(blocking=False):
            return False
        self._set_refresh_state(True)

        def _worker() -> None:
            try:
                from scripts.fetch_verified_sources import refresh_sources

                result = refresh_sources(root=self.root, force=force, verify_docs=verify_docs)
                self._set_refresh_state(False, result=result)
            except Exception as exc:
                self._set_refresh_state(False, error=str(exc))
            finally:
                self.refresh_lock.release()

        thread = threading.Thread(target=_worker, name="telluric-refresh", daemon=True)
        thread.start()
        return True

    def load_manifest_safe(self) -> dict[str, Any] | None:
        manifest_path = self.data_dir / "provenance_manifest.json"
        if not manifest_path.is_file():
            return None
        try:
            return loads_strict(manifest_path.read_bytes())
        except Exception:
            return None

    def load_manifest_for_snapshot(self, snapshot_id: str | None) -> dict[str, Any]:
        if snapshot_id is None:
            manifest = self.load_manifest_safe()
            if manifest is None:
                raise SourceUnavailableError(
                    "Doğrulanmış kaynak manifestosu bulunamadı. Önce veri yenilemesi çalıştırın."
                )
            return manifest

        manifest_path = self.data_dir / "verified" / snapshot_id / "manifest.json"
        if not manifest_path.is_file():
            raise NotFoundError(
                "Belirtilen snapshot bulunamadı.",
                details={"snapshot_id": snapshot_id},
            )
        return loads_strict(manifest_path.read_bytes())

    def source_hashes_from_manifest(
        self, manifest: dict[str, Any], source_ids: list[str]
    ) -> dict[str, str]:
        hashes: dict[str, str] = {}
        sources = manifest.get("sources", [])
        by_id = {s.get("source_id"): s for s in sources if isinstance(s, dict)}
        for sid in source_ids:
            entry = by_id.get(sid)
            if entry and isinstance(entry.get("sha256"), str):
                hashes[sid] = entry["sha256"]
        return hashes

    def _verify_source_file_checksum(self, manifest: dict[str, Any], source_id: str) -> Path:
        sources = manifest.get("sources", [])
        entry = next((s for s in sources if s.get("source_id") == source_id), None)
        if not entry:
            raise SourceUnavailableError(
                f"{source_id} manifestoda bulunamadı.",
                details={"source_id": source_id},
            )
        local_path_rel = entry.get("local_path")
        expected_hash = entry.get("sha256")
        if not local_path_rel or not expected_hash:
            raise SourceUnavailableError(
                f"{source_id} için doğrulanmış yerel dosya yok.",
                details={"source_id": source_id, "status": entry.get("status")},
            )
        data_root = self.data_dir.resolve()
        full_path = (data_root / local_path_rel).resolve()
        if not full_path.is_relative_to(data_root) or not full_path.is_file():
            raise SourceUnavailableError(
                f"{source_id} yerel dosyasına erişilemiyor.",
                details={"source_id": source_id},
            )
        actual_hash = sha256_file(full_path)
        if actual_hash != expected_hash:
            raise ChecksumMismatchError(
                f"{source_id} SHA-256 doğrulaması başarısız oldu.",
                details={
                    "source_id": source_id,
                    "expected_sha256": expected_hash,
                    "actual_sha256": actual_hash,
                },
            )
        return full_path

    def load_verified_catalog(self, snapshot_id: str | None = None) -> tuple[Catalog, dict[str, Any]]:
        manifest = self.load_manifest_for_snapshot(snapshot_id)
        resolved_id = str(manifest.get("snapshot_id"))
        self._verify_source_file_checksum(manifest, "SRC-01")
        try:
            from core.catalog import load_catalog

            catalog = load_catalog(self.data_dir, resolved_id)
        except TelluricError:
            raise
        except FileNotFoundError as exc:
            raise SourceUnavailableError(
                "Katalog verisi bulunamadı.",
                details={"snapshot_id": resolved_id, "reason": str(exc)},
            ) from exc
        except Exception as exc:
            raise SourceUnavailableError(
                "Katalog verisi okunamadı.",
                details={"snapshot_id": resolved_id, "reason": str(exc)},
            ) from exc
        return catalog, manifest

    def list_available_snapshots(self) -> list[dict[str, Any]]:
        verified_dir = self.data_dir / "verified"
        if not verified_dir.is_dir():
            return []
        active_manifest = self.load_manifest_safe()
        active_id = active_manifest.get("snapshot_id") if active_manifest else None
        items: list[dict[str, Any]] = []
        for entry in sorted(verified_dir.iterdir(), reverse=True):
            if not entry.is_dir():
                continue
            mpath = entry / "manifest.json"
            if not mpath.is_file():
                continue
            try:
                m = loads_strict(mpath.read_bytes())
            except Exception:
                continue
            sources = m.get("sources", [])
            src01 = next((s for s in sources if s.get("source_id") == "SRC-01"), None)
            items.append(
                {
                    "snapshot_id": m.get("snapshot_id", entry.name),
                    "created_utc": m.get("created_utc"),
                    "previous_snapshot_id": m.get("previous_snapshot_id"),
                    "is_active": m.get("snapshot_id") == active_id,
                    "catalog_status": src01.get("status") if src01 else "pending",
                    "catalog_record_count": src01.get("record_count") if src01 else None,
                    "generated_ms": src01.get("generated_ms") if src01 else None,
                }
            )
        return items

    def load_methods_config(self) -> dict[str, Any]:
        path = self.config_dir / "methods.json"
        if not path.is_file():
            raise NotFoundError("methods.json yapılandırma dosyası bulunamadı.")
        return loads_strict(path.read_bytes())

    def load_sources_registry(self) -> list[dict[str, Any]]:
        path = self.config_dir / "sources.json"
        if not path.is_file():
            return []
        raw = loads_strict(path.read_bytes())
        columns = raw.get("columns", [])
        rows = raw.get("rows", [])
        if columns and rows:
            return [dict(zip(columns, row)) for row in rows]
        if isinstance(raw.get("sources"), list):
            return raw["sources"]
        return []

    def get_merged_sources(self) -> tuple[list[dict[str, Any]], str | None]:
        manifest = self.load_manifest_safe()
        snapshot_id = manifest.get("snapshot_id") if manifest else None
        manifest_by_id: dict[str, dict[str, Any]] = {}
        if manifest:
            for item in manifest.get("sources", []):
                if isinstance(item, dict) and item.get("source_id"):
                    manifest_by_id[str(item["source_id"])] = item

        registry = self.load_sources_registry()
        merged: list[dict[str, Any]] = []
        seen: set[str] = set()
        for reg in registry:
            sid = str(reg.get("source_id", ""))
            seen.add(sid)
            if sid in manifest_by_id:
                merged.append(manifest_by_id[sid])
            else:
                merged.append(
                    {
                        **reg,
                        "status": "pending",
                        "http_status": None,
                        "retrieved_utc": None,
                        "checked_utc": None,
                        "sha256": None,
                        "bytes": None,
                        "record_count": None,
                        "local_path": None,
                        "evidence_path": None,
                        "generated_ms": None,
                        "assertions": [],
                        "error": None,
                    }
                )
        for sid, entry in manifest_by_id.items():
            if sid not in seen:
                merged.append(entry)
        return merged, snapshot_id


def _elapsed_ms(start: float) -> float:
    return (time.perf_counter() - start) * 1000.0


def _ensure_provenance_experiment_id(result: dict[str, Any], experiment_id: str) -> dict[str, Any]:
    prov = result.get("provenance")
    if isinstance(prov, dict):
        for ref in prov.values():
            if isinstance(ref, dict):
                ref["experiment_id"] = experiment_id
    return result


# ---------------------------------------------------------------------------
# GET Handlers
# ---------------------------------------------------------------------------


def handle_health(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    manifest = ctx.load_manifest_safe()
    snapshot_id = manifest.get("snapshot_id") if manifest else None
    src01_status = None
    if manifest:
        src01 = next((s for s in manifest.get("sources", []) if s.get("source_id") == "SRC-01"), None)
        if src01:
            src01_status = src01.get("status")
    data = {
        "status": "ok",
        "service": "TELLURIC",
        "version": ctx.version,
        "started_utc": ctx.started_utc,
        "snapshot_id": snapshot_id,
        "catalog_status": src01_status or "unavailable",
        "refresh": ctx.get_refresh_status(),
    }
    return 200, build_success(
        data,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=["SRC-01"] if snapshot_id else [],
    )


def handle_config(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    manifest = ctx.load_manifest_safe()
    snapshot_id = manifest.get("snapshot_id") if manifest else None
    data = {
        "version": ctx.version,
        "defaults": ctx.defaults,
        "bounds": PARAMETER_BOUNDS,
    }
    return 200, build_success(
        data,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
    )


def handle_catalog(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    raw_sid = query.get("snapshot_id", [None])[0]
    snapshot_id = validate_snapshot_id(raw_sid) if raw_sid else None
    catalog, _manifest = ctx.load_verified_catalog(snapshot_id)

    events = list(catalog.events)
    min_mag_raw = query.get("min_mag", [None])[0]
    if min_mag_raw is not None:
        try:
            min_mag = float(min_mag_raw)
        except ValueError as exc:
            raise InvalidParameterError("Geçersiz min_mag parametresi.") from exc
        events = [e for e in events if e.mag >= min_mag]

    data = {
        "generated_ms": catalog.generated_ms,
        "raw_count": catalog.raw_count,
        "excluded_count": catalog.excluded_count,
        "events": [e.to_dict() for e in events],
    }
    return 200, build_success(
        data,
        snapshot_id=catalog.snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=["SRC-01", "SRC-08", "SRC-09"],
    )


def handle_catalog_latest(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    manifest = ctx.load_manifest_for_snapshot(None)
    snapshot_id = str(manifest.get("snapshot_id"))
    path = ctx._verify_source_file_checksum(manifest, "SRC-02")
    raw = loads_strict(path.read_bytes())
    features = raw.get("features") or []
    event_data: dict[str, Any] | None = None
    if features:
        feat = features[0]
        props = feat.get("properties") or {}
        coords = (feat.get("geometry") or {}).get("coordinates") or [None, None, None]
        event_data = {
            "id": feat.get("id"),
            "time_ms": props.get("time"),
            "updated_ms": props.get("updated"),
            "lon": coords[0] if len(coords) > 0 else None,
            "lat": coords[1] if len(coords) > 1 else None,
            "depth_km": coords[2] if len(coords) > 2 else None,
            "mag": props.get("mag"),
            "mag_type": props.get("magType"),
            "place": props.get("place"),
            "status": props.get("status"),
            "network": props.get("net"),
            "url": props.get("url"),
            "source_id": "SRC-02",
        }
    return 200, build_success(
        {
            "generated_ms": (raw.get("metadata") or {}).get("generated"),
            "event": event_data,
        },
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=["SRC-02", "SRC-10"],
    )


def handle_catalog_focus(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    plate = str(query.get("plate", [ctx.defaults.get("data", {}).get("focus_plate", "35")])[0]).strip()
    if not plate or not plate.isdigit() or len(plate) > 3:
        raise InvalidParameterError("Geçersiz plaka kodu.", details={"plate": plate})

    manifest = ctx.load_manifest_for_snapshot(None)
    snapshot_id = str(manifest.get("snapshot_id"))
    ctx._verify_source_file_checksum(manifest, "SRC-03")
    try:
        from core.catalog import load_focus_city

        city = load_focus_city(ctx.data_dir, plate=plate)
    except TelluricError:
        raise
    except Exception as exc:
        raise SourceUnavailableError(
            "Referans şehir verisi okunamadı.",
            details={"plate": plate, "reason": str(exc)},
        ) from exc

    return 200, build_success(
        city,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=["SRC-03"],
    )


def handle_map_world(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    manifest = ctx.load_manifest_for_snapshot(None)
    snapshot_id = str(manifest.get("snapshot_id"))
    path = ctx._verify_source_file_checksum(manifest, "SRC-04")
    geojson = loads_strict(path.read_bytes())
    return 200, build_success(
        geojson,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=["SRC-04", "SRC-22"],
    )


def handle_summary(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    raw_sid = query.get("snapshot_id", [None])[0]
    snapshot_id = validate_snapshot_id(raw_sid) if raw_sid else None
    catalog, manifest = ctx.load_verified_catalog(snapshot_id)
    warnings: list[str] = []
    source_ids = ["SRC-01", "SRC-08", "SRC-09"]

    events = catalog.events
    event_count = len(events)
    max_event: Event | None = max(events, key=lambda e: e.mag) if events else None

    focus_city: dict[str, Any] | None = None
    nearest_info: dict[str, Any] | None = None
    try:
        ctx._verify_source_file_checksum(manifest, "SRC-03")
        from core.catalog import load_focus_city, nearest_event

        plate = str(ctx.defaults.get("data", {}).get("focus_plate", "35"))
        focus_city = load_focus_city(ctx.data_dir, plate=plate)
        source_ids.extend(["SRC-03", "SRC-11"])
        if events and focus_city is not None:
            lat = float(focus_city["lat"])
            lon = float(focus_city["lon"])
            res = nearest_event(events, lat=lat, lon=lon)
            if res is not None:
                ev, dist_km = res
                nearest_info = {
                    "event_id": ev.id,
                    "place": ev.place,
                    "mag": ev.mag,
                    "mag_type": ev.mag_type,
                    "time_ms": ev.time_ms,
                    "distance_km": round(float(dist_km), 3),
                }
    except Exception as exc:
        warnings.append(f"İzmir referans uzaklığı hesaplanamadı: {exc}")

    # Build 28-day UTC daily histogram aligned to catalog.generated_ms
    days = int(ctx.defaults.get("orbit", {}).get("days", 28))
    day_ms = 86_400_000
    end_ms = catalog.generated_ms
    start_ms = end_ms - days * day_ms
    counts = [0] * days
    for ev in events:
        if start_ms <= ev.time_ms < end_ms:
            idx = min(days - 1, max(0, int((ev.time_ms - start_ms) // day_ms)))
            counts[idx] += 1
    timeline = [
        {
            "day_index": i,
            "start_ms": start_ms + i * day_ms,
            "end_ms": start_ms + (i + 1) * day_ms,
            "count": counts[i],
        }
        for i in range(days)
    ]

    data = {
        "event_count": event_count,
        "raw_count": catalog.raw_count,
        "excluded_count": catalog.excluded_count,
        "generated_ms": catalog.generated_ms,
        "max_mag": max_event.mag if max_event else None,
        "max_mag_type": max_event.mag_type if max_event else None,
        "max_event_id": max_event.id if max_event else None,
        "max_event_place": max_event.place if max_event else None,
        "focus_city": focus_city,
        "nearest_to_focus": nearest_info,
        "timeline": timeline,
    }
    return 200, build_success(
        data,
        snapshot_id=catalog.snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=source_ids,
        warnings=warnings,
    )


def handle_sources(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    sources, snapshot_id = ctx.get_merged_sources()
    return 200, build_success(
        {"sources": sources, "count": len(sources)},
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=[s.get("source_id") for s in sources if s.get("source_id")],
    )


def handle_source_detail(ctx: AppContext, source_id: str) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    validate_source_id(source_id)
    sources, snapshot_id = ctx.get_merged_sources()
    entry = next((s for s in sources if s.get("source_id") == source_id), None)
    if entry is None:
        raise NotFoundError("Kaynak bulunamadı.", details={"source_id": source_id})
    return 200, build_success(
        entry,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=[source_id],
    )


def handle_methods(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    methods = ctx.load_methods_config()
    manifest = ctx.load_manifest_safe()
    snapshot_id = manifest.get("snapshot_id") if manifest else None
    all_src_ids = sorted(
        {sid for m in methods.get("methods", []) for sid in m.get("source_ids", [])}
    )
    return 200, build_success(
        methods,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=all_src_ids,
    )


def handle_snapshots(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    snapshots = ctx.list_available_snapshots()
    active_id = next((s["snapshot_id"] for s in snapshots if s.get("is_active")), None)
    return 200, build_success(
        {"snapshots": snapshots, "count": len(snapshots)},
        snapshot_id=active_id,
        duration_ms=_elapsed_ms(t0),
    )


def handle_experiments_list(ctx: AppContext, query: dict[str, list[str]]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    items = list_experiments(ctx.data_dir)
    manifest = ctx.load_manifest_safe()
    snapshot_id = manifest.get("snapshot_id") if manifest else None
    return 200, build_success(
        {"experiments": items, "count": len(items)},
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
    )


def handle_experiment_detail(ctx: AppContext, experiment_id: str) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    validate_experiment_id(experiment_id)
    record = load_experiment(ctx.data_dir, experiment_id)
    return 200, build_success(
        record.to_dict(),
        snapshot_id=record.snapshot_id,
        experiment_id=record.experiment_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=sorted(record.source_hashes.keys()),
    )


def handle_experiment_export(ctx: AppContext, experiment_id: str) -> tuple[int, dict[str, Any], str]:
    validate_experiment_id(experiment_id)
    record = load_experiment(ctx.data_dir, experiment_id)
    filename = f"telluric-{record.engine}-{record.experiment_id[:12]}.json"
    return 200, record.to_dict(), filename


def handle_experiment_events_csv(ctx: AppContext, experiment_id: str) -> tuple[int, str, str]:
    validate_experiment_id(experiment_id)
    record = load_experiment(ctx.data_dir, experiment_id)
    csv_text = export_experiment_events_csv(record)
    filename = f"telluric-{record.engine}-{record.experiment_id[:12]}-events.csv"
    return 200, csv_text, filename


# ---------------------------------------------------------------------------
# POST Handlers
# ---------------------------------------------------------------------------


def handle_refresh(ctx: AppContext, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    force, verify_docs = validate_refresh_request(body)
    started = ctx.start_background_refresh(force=force, verify_docs=verify_docs)
    if not started:
        raise RefreshRunningError(
            "Bir veri yenileme işlemi zaten devam ediyor.",
            details=ctx.get_refresh_status(),
        )
    manifest = ctx.load_manifest_safe()
    return 202, build_success(
        {
            "status": "refresh_started",
            "force": force,
            "verify_docs": verify_docs,
        },
        snapshot_id=manifest.get("snapshot_id") if manifest else None,
        duration_ms=_elapsed_ms(t0),
    )


def handle_verify(ctx: AppContext, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    manifest = ctx.load_manifest_for_snapshot(None)
    snapshot_id = str(manifest.get("snapshot_id"))
    try:
        from scripts.verify_manifest import verify_manifest_on_disk

        report = verify_manifest_on_disk(ctx.data_dir)
    except ImportError:
        # Fallback direct disk checksum check if verify_manifest exposes a different function name
        checked: list[dict[str, Any]] = []
        all_ok = True
        data_root = ctx.data_dir.resolve()
        for src in manifest.get("sources", []):
            sid = src.get("source_id")
            local_rel = src.get("local_path")
            expected = src.get("sha256")
            if not local_rel or not expected:
                continue
            full = (data_root / local_rel).resolve()
            if not full.is_relative_to(data_root) or not full.is_file():
                checked.append({"source_id": sid, "ok": False, "reason": "missing_file"})
                all_ok = False
                continue
            actual = sha256_file(full)
            ok = actual == expected
            if not ok:
                all_ok = False
            checked.append(
                {
                    "source_id": sid,
                    "ok": ok,
                    "expected_sha256": expected,
                    "actual_sha256": actual,
                }
            )
        report = {"ok": all_ok, "snapshot_id": snapshot_id, "checked": checked}
    except ChecksumMismatchError:
        raise
    except Exception as exc:
        raise SourceUnavailableError(
            "Doğrulama çalıştırılamadı.",
            details={"reason": str(exc)},
        ) from exc

    return 200, build_success(
        report,
        snapshot_id=snapshot_id,
        duration_ms=_elapsed_ms(t0),
        source_ids=["SRC-01", "SRC-02", "SRC-03", "SRC-04"],
    )


def handle_strata_run(ctx: AppContext, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    snapshot_id, cluster_cfg = validate_strata_request(body, ctx.defaults)
    if not ctx.compute_semaphore.acquire(blocking=False):
        raise ServerBusyError("Sunucu yoğun; aynı anda en fazla iki ağır hesaplama çalıştırılabilir.")
    try:
        catalog, manifest = ctx.load_verified_catalog(snapshot_id)
        days = int(ctx.defaults.get("orbit", {}).get("days", 28))
        end_ms = catalog.generated_ms
        start_ms = end_ms - days * 86_400_000
        from core.catalog import filter_events
        from engines.strata import run_strata

        events = filter_events(catalog, start_ms=start_ms, end_ms=end_ms, min_mag=cluster_cfg.min_mag)
        if len(events) == 0:
            raise InsufficientDataError(
                "Seçilen filtreler için uygun deprem kaydı bulunamadı.",
                details={"min_mag": cluster_cfg.min_mag},
            )
        raw_result = normalize_for_json(run_strata(events, cluster_cfg))
        source_hashes = ctx.source_hashes_from_manifest(manifest, ["SRC-01"])
        parameters = cluster_cfg.to_dict()

        record = save_experiment(
            data_dir=ctx.data_dir,
            snapshot_id=catalog.snapshot_id,
            engine="strata",
            engine_version=ctx.version,
            source_hashes=source_hashes,
            parameters=parameters,
            input_event_ids=[e.id for e in events],
            parent_experiment_ids=[],
            result=raw_result,
        )
        result = _ensure_provenance_experiment_id(dict(record.result), record.experiment_id)
        return 200, build_success(
            result,
            snapshot_id=record.snapshot_id,
            experiment_id=record.experiment_id,
            duration_ms=_elapsed_ms(t0),
            source_ids=["SRC-01", "SRC-11", "SRC-12", "SRC-13"],
        )
    finally:
        ctx.compute_semaphore.release()


def handle_orbit_run(ctx: AppContext, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    snapshot_id, orbit_cfg, include_grid = validate_orbit_request(body, ctx.defaults)
    if not ctx.compute_semaphore.acquire(blocking=False):
        raise ServerBusyError("Sunucu yoğun; aynı anda en fazla iki ağır hesaplama çalıştırılabilir.")
    try:
        catalog, manifest = ctx.load_verified_catalog(snapshot_id)
        from engines.orbit import run_orbit

        raw_result = normalize_for_json(
            run_orbit(catalog, orbit_cfg, include_grid=include_grid)
        )
        source_hashes = ctx.source_hashes_from_manifest(manifest, ["SRC-01"])
        parameters = {
            **orbit_cfg.to_dict(),
            "include_grid": include_grid,
        }
        input_ids = [e.id for e in catalog.events if e.mag >= orbit_cfg.cluster.min_mag]

        record = save_experiment(
            data_dir=ctx.data_dir,
            snapshot_id=catalog.snapshot_id,
            engine="orbit",
            engine_version=ctx.version,
            source_hashes=source_hashes,
            parameters=parameters,
            input_event_ids=input_ids,
            parent_experiment_ids=[],
            result=raw_result,
        )
        result = _ensure_provenance_experiment_id(dict(record.result), record.experiment_id)
        return 200, build_success(
            result,
            snapshot_id=record.snapshot_id,
            experiment_id=record.experiment_id,
            duration_ms=_elapsed_ms(t0),
            source_ids=["SRC-01", "SRC-14", "SRC-15", "SRC-16", "SRC-17", "SRC-18", "SRC-19", "SRC-20"],
        )
    finally:
        ctx.compute_semaphore.release()


def handle_aperture_run(ctx: AppContext, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    t0 = time.perf_counter()
    snapshot_id, orbit_experiment_id, orbit_cfg, aperture_cfg = validate_aperture_request(
        body, ctx.defaults
    )
    if not ctx.compute_semaphore.acquire(blocking=False):
        raise ServerBusyError("Sunucu yoğun; aynı anda en fazla iki ağır hesaplama çalıştırılabilir.")
    try:
        catalog, manifest = ctx.load_verified_catalog(snapshot_id)
        parent_ids: list[str] = []
        if orbit_experiment_id is not None:
            parent = load_experiment(ctx.data_dir, orbit_experiment_id)
            if parent.engine != "orbit":
                raise InvalidParameterError(
                    "orbit_experiment_id bir ORBIT deneyine ait olmalıdır.",
                    details={"engine": parent.engine},
                )
            if parent.snapshot_id != catalog.snapshot_id:
                raise SnapshotMismatchError(
                    "ORBIT deneyi belirtilen snapshot ile eşleşmiyor.",
                    details={
                        "requested_snapshot_id": catalog.snapshot_id,
                        "orbit_snapshot_id": parent.snapshot_id,
                    },
                )
            p_params = parent.parameters or {}
            if (
                p_params.get("weights") != orbit_cfg.weights
                or p_params.get("replay") != orbit_cfg.replay
                or p_params.get("cluster") != orbit_cfg.cluster.to_dict()
            ):
                raise SnapshotMismatchError(
                    "ORBIT deneyi belirtilen model yapılandırmasıyla eşleşmiyor.",
                    details={"orbit_experiment_id": orbit_experiment_id},
                )
            parent_ids.append(orbit_experiment_id)

        from engines.aperture import run_aperture

        raw_result = normalize_for_json(run_aperture(catalog, orbit_cfg, aperture_cfg))
        source_hashes = ctx.source_hashes_from_manifest(manifest, ["SRC-01"])
        parameters = {
            **aperture_cfg.to_dict(),
            "orbit": orbit_cfg.to_dict(),
            "orbit_experiment_id": orbit_experiment_id,
        }
        input_ids = [e.id for e in catalog.events if e.mag >= orbit_cfg.cluster.min_mag]

        record = save_experiment(
            data_dir=ctx.data_dir,
            snapshot_id=catalog.snapshot_id,
            engine="aperture",
            engine_version=ctx.version,
            source_hashes=source_hashes,
            parameters=parameters,
            input_event_ids=input_ids,
            parent_experiment_ids=parent_ids,
            result=raw_result,
        )
        result = _ensure_provenance_experiment_id(dict(record.result), record.experiment_id)
        return 200, build_success(
            result,
            snapshot_id=record.snapshot_id,
            experiment_id=record.experiment_id,
            duration_ms=_elapsed_ms(t0),
            source_ids=["SRC-01", "SRC-11", "SRC-21"],
        )
    finally:
        ctx.compute_semaphore.release()


def handle_pipeline_run(ctx: AppContext, body: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    """Run integrated STRATA -> ORBIT (origin vs filtered) -> APERTURE + 3-window rolling backtest."""
    t0 = time.perf_counter()
    allowed_keys = {"snapshot_id", "budget", "radius_km"}
    extra = set(body.keys()) - allowed_keys
    if extra:
        raise InvalidParameterError(
            "Beklenmeyen parametre gönderildi.",
            details={"unknown_keys": sorted(extra)},
        )
    snapshot_id = validate_snapshot_id(body.get("snapshot_id")) if body.get("snapshot_id") is not None else None
    budget_raw = body.get("budget", 8)
    radius_raw = body.get("radius_km", 250.0)
    try:
        budget = int(budget_raw)
        radius_km = float(radius_raw)
    except (TypeError, ValueError) as exc:
        raise InvalidParameterError("Geçersiz bütçe veya yarıçap değeri.") from exc
    if not (1 <= budget <= 30) or not (50.0 <= radius_km <= 1000.0):
        raise InvalidParameterError("Bütçe 1-30, yarıçap 50-1000 km aralığında olmalıdır.")

    if not ctx.compute_semaphore.acquire(blocking=False):
        raise ServerBusyError("Sunucu yoğun; aynı anda en fazla iki ağır hesaplama çalıştırılabilir.")
    try:
        catalog, _ = ctx.load_verified_catalog(snapshot_id)
        from engines.pipeline import run_integrated_pipeline

        raw_result = normalize_for_json(
            run_integrated_pipeline(catalog, budget=budget, radius_km=radius_km)
        )
        return 200, build_success(
            raw_result,
            snapshot_id=catalog.snapshot_id,
            duration_ms=_elapsed_ms(t0),
            source_ids=["SRC-01", "SRC-11", "SRC-12", "SRC-13", "SRC-14", "SRC-15", "SRC-18", "SRC-19", "SRC-20", "SRC-21"],
        )
    finally:
        ctx.compute_semaphore.release()
