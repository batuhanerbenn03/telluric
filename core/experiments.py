"""Immutable experiment persistence, indexing, and CSV export."""

from __future__ import annotations

import csv
import io
import re
from pathlib import Path
from typing import Any

from core.errors import InvalidParameterError, NotFoundError
from core.models import EngineName, ExperimentRecord
from core.serialization import (
    atomic_write_json,
    compute_experiment_id,
    loads_strict,
    utc_now_iso,
)

_EXPERIMENT_ID_RE = re.compile(r"^[a-f0-9]{64}$")


def validate_experiment_id(experiment_id: str) -> str:
    """Validate that an experiment ID is a 64-character lowercase SHA-256 hex digest."""
    if not isinstance(experiment_id, str) or not _EXPERIMENT_ID_RE.match(experiment_id):
        raise InvalidParameterError(
            "Geçersiz deney kimliği biçimi.",
            details={"experiment_id": experiment_id},
        )
    return experiment_id


def _experiments_dir(data_dir: Path) -> Path:
    return data_dir / "experiments"


def _experiment_path(data_dir: Path, experiment_id: str) -> Path:
    validate_experiment_id(experiment_id)
    base = _experiments_dir(data_dir).resolve()
    target = (base / f"{experiment_id}.json").resolve()
    if target.parent != base:
        raise InvalidParameterError("Geçersiz deney dosya yolu.")
    return target


def save_experiment(
    *,
    data_dir: Path,
    snapshot_id: str,
    engine: EngineName,
    engine_version: str,
    source_hashes: dict[str, str],
    parameters: dict[str, Any],
    input_event_ids: list[str],
    parent_experiment_ids: list[str],
    result: dict[str, Any],
) -> ExperimentRecord:
    """Persist an immutable experiment record. Reuses existing record if ID already exists."""
    experiment_id = compute_experiment_id(
        engine=engine,
        version=engine_version,
        source_hashes=source_hashes,
        parameters=parameters,
    )
    path = _experiment_path(data_dir, experiment_id)

    if path.exists():
        existing = load_experiment(data_dir, experiment_id)
        return existing

    record = ExperimentRecord(
        schema_version="1.0",
        experiment_id=experiment_id,
        snapshot_id=snapshot_id,
        engine=engine,
        engine_version="1.0.0",
        created_utc=utc_now_iso(),
        source_hashes=dict(sorted(source_hashes.items())),
        parameters=parameters,
        input_event_ids=list(input_event_ids),
        parent_experiment_ids=list(parent_experiment_ids),
        result=result,
    )
    atomic_write_json(path, record.to_dict(), indent=2)
    return record


def load_experiment(data_dir: Path, experiment_id: str) -> ExperimentRecord:
    """Load an immutable experiment record by its SHA-256 ID."""
    path = _experiment_path(data_dir, experiment_id)
    if not path.is_file():
        raise NotFoundError(
            "Deney kaydı bulunamadı.",
            details={"experiment_id": experiment_id},
        )
    raw = loads_strict(path.read_bytes())
    return ExperimentRecord(
        schema_version=raw["schema_version"],
        experiment_id=raw["experiment_id"],
        snapshot_id=raw["snapshot_id"],
        engine=raw["engine"],
        engine_version=raw["engine_version"],
        created_utc=raw["created_utc"],
        source_hashes=raw["source_hashes"],
        parameters=raw["parameters"],
        input_event_ids=raw["input_event_ids"],
        parent_experiment_ids=raw["parent_experiment_ids"],
        result=raw["result"],
    )


def list_experiments(data_dir: Path) -> list[dict[str, Any]]:
    """Return lightweight index of persisted experiments sorted newest first."""
    exp_dir = _experiments_dir(data_dir)
    if not exp_dir.is_dir():
        return []

    items: list[dict[str, Any]] = []
    for path in exp_dir.glob("*.json"):
        if not _EXPERIMENT_ID_RE.match(path.stem):
            continue
        try:
            raw = loads_strict(path.read_bytes())
        except Exception:
            continue
        result = raw.get("result") or {}
        summary: dict[str, Any] = {}
        engine = raw.get("engine")
        if engine == "strata":
            summary = {
                "event_count": result.get("event_count"),
                "cluster_count": result.get("cluster_count"),
                "noise_count": result.get("noise_count"),
                "group_count": result.get("group_count"),
            }
        elif engine == "orbit":
            summary = {
                "weights": result.get("weights"),
                "replay": result.get("replay"),
                "test_ig": result.get("test_ig"),
                "selected": result.get("selected"),
                "test_count": result.get("test_count"),
            }
        elif engine == "aperture":
            greedy = result.get("greedy") or {}
            summary = {
                "budget": result.get("budget"),
                "radius_km": result.get("radius_km"),
                "target_mode": result.get("target_mode"),
                "training_covered": greedy.get("training_covered"),
                "test_covered": greedy.get("test_covered"),
            }
        items.append(
            {
                "experiment_id": raw.get("experiment_id"),
                "snapshot_id": raw.get("snapshot_id"),
                "engine": engine,
                "engine_version": raw.get("engine_version"),
                "created_utc": raw.get("created_utc"),
                "parameters": raw.get("parameters", {}),
                "parent_experiment_ids": raw.get("parent_experiment_ids", []),
                "input_event_count": len(raw.get("input_event_ids", [])),
                "summary": summary,
            }
        )

    items.sort(key=lambda r: (str(r.get("created_utc", "")), str(r.get("experiment_id", ""))), reverse=True)
    return items


def export_experiment_events_csv(record: ExperimentRecord) -> str:
    """Export referenced event-level results for an experiment as UTF-8 CSV."""
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    result = record.result or {}

    if record.engine == "strata":
        writer.writerow(["event_id", "cluster_id", "group_id", "role", "event_weight", "group_weight"])
        for member in result.get("members", []):
            writer.writerow(
                [
                    member.get("event_id", ""),
                    "" if member.get("cluster_id") is None else member.get("cluster_id"),
                    member.get("group_id", ""),
                    member.get("role", ""),
                    member.get("event_weight", ""),
                    member.get("group_weight", ""),
                ]
            )
    elif record.engine == "orbit":
        writer.writerow(["event_id", "log_relative_density"])
        for contrib in result.get("contributions", []):
            writer.writerow(
                [
                    contrib.get("event_id", ""),
                    contrib.get("log_relative_density", ""),
                ]
            )
    elif record.engine == "aperture":
        writer.writerow(["strategy", "order", "event_id", "lat", "lon", "marginal_gain", "cumulative_gain"])
        for strategy_name in ("greedy", "baseline"):
            strategy = result.get(strategy_name) or {}
            for sel in strategy.get("selected", []):
                writer.writerow(
                    [
                        strategy_name,
                        sel.get("order", ""),
                        sel.get("event_id", ""),
                        sel.get("lat", ""),
                        sel.get("lon", ""),
                        sel.get("marginal_gain", ""),
                        sel.get("cumulative_gain", ""),
                    ]
                )
    else:
        writer.writerow(["event_id"])
        for eid in record.input_event_ids:
            writer.writerow([eid])

    return buf.getvalue()
