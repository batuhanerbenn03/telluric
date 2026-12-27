"""ORBIT — Spherical von Mises-Fisher KDE and retrospective evaluation engine.

Pure Python + NumPy (float64) implementation of the TELLURIC Flagship 02
specification in ``design/ASTRA_63_BLUEPRINT.md``.
"""

from __future__ import annotations

import math
from typing import Any

import numpy as np
from numpy.typing import NDArray

from core.geometry import unit_vectors
from core.models import Catalog, ClusterConfig, Event, OrbitConfig, ReplayMode, WeightMode
from engines.strata import build_neighborhoods, expand_clusters, sample_weights

FloatArray = NDArray[np.float64]

DAY_MS: int = 86_400_000
STUDY_DAYS: int = 28
VALIDATION_START_DAYS_AGO: int = 10
TEST_START_DAYS_AGO: int = 5

KAPPAS: tuple[float, ...] = (0.0, 4.0, 16.0, 64.0, 256.0, 1024.0, 4096.0, 16384.0)
NONZERO_KAPPAS: tuple[float, ...] = (4.0, 16.0, 64.0, 256.0, 1024.0, 4096.0, 16384.0)
ALPHAS: tuple[float, ...] = (0.0, 0.05, 0.20)

MIN_TRAIN_RECORDS: int = 50
MIN_VALIDATION_RECORDS: int = 10
MIN_TEST_RECORDS: int = 10

DEFAULT_RASTER_WIDTH: int = 360
DEFAULT_RASTER_HEIGHT: int = 180
DEFAULT_BATCH_SIZE: int = 512

ORBIT_METHOD_SOURCES: tuple[str, ...] = (
    "SRC-11",
    "SRC-12",
    "SRC-13",
    "SRC-14",
    "SRC-15",
    "SRC-16",
    "SRC-17",
    "SRC-18",
    "SRC-19",
    "SRC-20",
    "SRC-23",
)


def _sort_events(events: tuple[Event, ...] | list[Event]) -> tuple[Event, ...]:
    """Return events sorted deterministically ascending by (time_ms, id)."""
    return tuple(sorted(events, key=lambda event: (event.time_ms, event.id)))


def _events_xyz(events: tuple[Event, ...]) -> FloatArray:
    """Convert a sequence of events into a float64 (N, 3) unit-vector matrix."""
    if not events:
        return np.empty((0, 3), dtype=np.float64)
    lat_deg = np.fromiter((event.lat for event in events), dtype=np.float64, count=len(events))
    lon_deg = np.fromiter((event.lon for event in events), dtype=np.float64, count=len(events))
    xyz = np.asarray(unit_vectors(lat_deg, lon_deg), dtype=np.float64)
    if xyz.ndim == 1:
        xyz = xyz.reshape(1, 3)
    return xyz


def _cluster_weights(
    events: tuple[Event, ...],
    cluster_config: ClusterConfig,
    mode: WeightMode,
) -> FloatArray:
    """Cluster a subset independently with STRATA and compute normalized float64 weights."""
    count = len(events)
    if count == 0:
        return np.empty((0,), dtype=np.float64)
    if mode == "event":
        return np.full((count,), 1.0 / float(count), dtype=np.float64)
    if mode != "group":
        raise ValueError(f"Unsupported weight mode: {mode!r}")
    _distances_km, neighbors = build_neighborhoods(events, cluster_config)
    labels, _core_mask = expand_clusters(neighbors, cluster_config.min_samples)
    weights = np.asarray(sample_weights(labels, mode), dtype=np.float64)
    if weights.shape != (count,):
        raise ValueError("STRATA sample_weights returned unexpected shape.")
    if not np.all(np.isfinite(weights)) or np.any(weights < 0.0):
        raise ValueError("Sample weights must be finite and nonnegative.")
    total = float(np.sum(weights))
    if total <= 0.0 or not math.isfinite(total):
        raise ValueError("Sample weights must have a positive finite sum.")
    return weights


def chronological_split(
    catalog: Catalog,
    replay: ReplayMode,
) -> dict[str, tuple[Event, ...]]:
    """Split catalog events into chronological train, validation, final_train, and test subsets.

    Windows relative to ``catalog.generated_ms`` (G) with ``D = 86_400_000`` ms:
        - train (A):       [G - 28D, G - 10D)
        - validation (B):  [G - 10D, G -  5D)
        - test (C):        [G -  5D, G)
        - final_train (H): [G - 28D, G -  5D)

    When ``replay == "revision_filtered"``, training records whose ``updated_ms``
    falls on or after the corresponding cutoff are excluded.
    """
    if replay not in ("origin", "revision_filtered"):
        raise ValueError(f"Unsupported replay mode: {replay!r}")

    generated_ms = int(catalog.generated_ms)
    study_start = generated_ms - STUDY_DAYS * DAY_MS
    validation_start = generated_ms - VALIDATION_START_DAYS_AGO * DAY_MS
    test_start = generated_ms - TEST_START_DAYS_AGO * DAY_MS
    study_end = generated_ms

    ordered = _sort_events(catalog.events)

    train: list[Event] = []
    validation: list[Event] = []
    final_train: list[Event] = []
    test: list[Event] = []

    for event in ordered:
        t = event.time_ms
        if t < study_start or t >= study_end:
            continue
        if t < validation_start:
            if replay == "origin" or event.updated_ms < validation_start:
                train.append(event)
            if replay == "origin" or event.updated_ms < test_start:
                final_train.append(event)
        elif t < test_start:
            validation.append(event)
            if replay == "origin" or event.updated_ms < test_start:
                final_train.append(event)
        else:
            test.append(event)

    return {
        "train": tuple(train),
        "validation": tuple(validation),
        "final_train": tuple(final_train),
        "test": tuple(test),
    }


def logsumexp_rows(values: np.ndarray) -> np.ndarray:
    """Compute numerically stable row-wise log-sum-exp in float64."""
    arr = np.asarray(values, dtype=np.float64)
    if arr.ndim == 1:
        arr = arr.reshape(1, -1)
    elif arr.ndim != 2:
        raise ValueError("logsumexp_rows expects a 1D or 2D array.")

    if arr.shape[1] == 0:
        return np.full((arr.shape[0],), -np.inf, dtype=np.float64)

    row_max = np.max(arr, axis=1, keepdims=True)
    finite_max = np.isfinite(row_max)
    safe_max = np.where(finite_max, row_max, 0.0)
    shifted = np.where(finite_max, arr - safe_max, -np.inf)
    sum_exp = np.sum(np.exp(shifted), axis=1)
    with np.errstate(divide="ignore"):
        result = np.where(finite_max[:, 0], safe_max[:, 0] + np.log(sum_exp), -np.inf)
    return np.asarray(result, dtype=np.float64)


def vmf_log_relative_density(
    query_xyz: np.ndarray,
    train_xyz: np.ndarray,
    weights: np.ndarray,
    *,
    kappa: float,
    alpha: float,
    batch_size: int = DEFAULT_BATCH_SIZE,
) -> np.ndarray:
    """Evaluate log(p_{kappa, alpha}(x) / (1 / (4*pi))) for query unit vectors.

    Uses the overflow-safe identity in float64:
        log q_kappa(x) = log(2*kappa) - log(-expm1(-2*kappa))
                         + logsumexp_i[log(w_i) + kappa * (x_i^T x - 1)]
    and mixes with the uniform background ``u(x) = 1 / (4*pi)`` via ``logaddexp``.
    """
    kappa_f = float(kappa)
    alpha_f = float(alpha)
    if not math.isfinite(kappa_f) or kappa_f < 0.0:
        raise ValueError("kappa must be finite and nonnegative.")
    if not math.isfinite(alpha_f) or alpha_f < 0.0 or alpha_f > 1.0:
        raise ValueError("alpha must be finite and within [0, 1].")
    if batch_size < 1:
        raise ValueError("batch_size must be at least 1.")

    q = np.asarray(query_xyz, dtype=np.float64)
    if q.ndim == 1:
        q = q.reshape(1, -1)
    if q.ndim != 2 or q.shape[1] != 3:
        raise ValueError("query_xyz must have shape (M, 3).")
    num_queries = q.shape[0]
    if num_queries == 0:
        return np.empty((0,), dtype=np.float64)

    if kappa_f == 0.0 or alpha_f == 1.0:
        return np.zeros((num_queries,), dtype=np.float64)

    t = np.asarray(train_xyz, dtype=np.float64)
    if t.ndim == 1:
        t = t.reshape(1, -1)
    if t.ndim != 2 or t.shape[1] != 3:
        raise ValueError("train_xyz must have shape (N, 3).")

    w = np.asarray(weights, dtype=np.float64)
    if w.ndim != 1 or w.shape[0] != t.shape[0]:
        raise ValueError("weights must be a 1D array matching train_xyz length.")
    if not np.all(np.isfinite(w)) or np.any(w < 0.0):
        raise ValueError("weights must be finite and nonnegative.")
    weight_sum = float(np.sum(w))
    if weight_sum <= 0.0 or not math.isfinite(weight_sum):
        raise ValueError("weights must have a positive finite sum.")

    pos_mask = w > 0.0
    t_pos = t[pos_mask]
    w_pos = w[pos_mask] / weight_sum
    log_w = np.log(w_pos)

    log_norm = math.log(2.0 * kappa_f) - math.log(-math.expm1(-2.0 * kappa_f))
    has_mixture = alpha_f > 0.0
    log_one_minus_alpha = math.log1p(-alpha_f) if has_mixture else 0.0
    log_alpha = math.log(alpha_f) if has_mixture else -math.inf

    out = np.empty((num_queries,), dtype=np.float64)
    for start in range(0, num_queries, batch_size):
        stop = min(start + batch_size, num_queries)
        dots = q[start:stop] @ t_pos.T
        np.clip(dots, -1.0, 1.0, out=dots)
        logits = log_w[np.newaxis, :] + kappa_f * (dots - 1.0)
        log_q = log_norm + logsumexp_rows(logits)
        if has_mixture:
            out[start:stop] = np.logaddexp(log_one_minus_alpha + log_q, log_alpha)
        else:
            out[start:stop] = log_q

    if not np.all(np.isfinite(out)):
        raise ValueError("Non-finite density value produced during vMF evaluation.")
    return out


def select_hyperparameters(
    train: tuple[Event, ...],
    validation: tuple[Event, ...],
    weights: np.ndarray,
) -> dict:
    """Score exactly 22 unique (kappa, alpha) candidates on validation and pick the best.

    Uniform (kappa=0, alpha=0) is evaluated once. Remaining 7 non-zero kappas
    are crossed with 3 alpha values for 1 + 7 * 3 = 22 total candidates.
    Ties break by smaller kappa, then smaller alpha.
    """
    if not train or not validation:
        raise ValueError("train and validation sets must be non-empty.")

    train_xyz = _events_xyz(train)
    val_xyz = _events_xyz(validation)
    w = np.asarray(weights, dtype=np.float64)

    candidates: list[dict[str, Any]] = [
        {
            "kappa": 0,
            "alpha": 0.0,
            "validation_ig": 0.0,
        }
    ]

    for kappa in NONZERO_KAPPAS:
        for alpha in ALPHAS:
            scores = vmf_log_relative_density(
                val_xyz,
                train_xyz,
                w,
                kappa=kappa,
                alpha=alpha,
                batch_size=DEFAULT_BATCH_SIZE,
            )
            mean_ig = float(np.mean(scores))
            if not math.isfinite(mean_ig):
                raise ValueError("Non-finite validation score encountered.")
            candidates.append(
                {
                    "kappa": int(kappa),
                    "alpha": float(alpha),
                    "validation_ig": mean_ig,
                }
            )

    selected = max(
        candidates,
        key=lambda c: (c["validation_ig"], -c["kappa"], -c["alpha"]),
    )
    return {
        "selected": dict(selected),
        "candidates": candidates,
    }


def evaluate_model(
    train: tuple[Event, ...],
    test: tuple[Event, ...],
    weights: np.ndarray,
    *,
    kappa: float,
    alpha: float,
) -> dict:
    """Evaluate a fitted vMF-KDE mixture on held-out test events."""
    if not train or not test:
        raise ValueError("train and test sets must be non-empty.")

    train_xyz = _events_xyz(train)
    test_xyz = _events_xyz(test)
    w = np.asarray(weights, dtype=np.float64)

    scores = vmf_log_relative_density(
        test_xyz,
        train_xyz,
        w,
        kappa=kappa,
        alpha=alpha,
        batch_size=DEFAULT_BATCH_SIZE,
    )
    test_ig = float(np.mean(scores))
    if not math.isfinite(test_ig):
        raise ValueError("Non-finite held-out test score encountered.")

    contributions = [
        {
            "event_id": event.id,
            "log_relative_density": float(score),
        }
        for event, score in zip(test, scores)
    ]

    return {
        "test_ig": test_ig,
        "uniform_ig": 0,
        "contributions": contributions,
    }


def density_grid(
    train: tuple[Event, ...],
    weights: np.ndarray,
    *,
    kappa: float,
    alpha: float,
    width: int = DEFAULT_RASTER_WIDTH,
    height: int = DEFAULT_RASTER_HEIGHT,
) -> dict:
    """Generate a global batched log-relative-density raster on a Plate Carree grid."""
    if width < 1 or height < 1:
        raise ValueError("Grid width and height must be positive integers.")

    dx = 360.0 / float(width)
    dy = -180.0 / float(height)
    lon0 = -180.0 + 0.5 * dx
    lat0 = 90.0 + 0.5 * dy

    lons = lon0 + np.arange(width, dtype=np.float64) * dx
    lats = lat0 + np.arange(height, dtype=np.float64) * dy
    lon_grid, lat_grid = np.meshgrid(lons, lats)

    query_xyz = np.asarray(unit_vectors(lat_grid.ravel(), lon_grid.ravel()), dtype=np.float64)
    train_xyz = _events_xyz(train)
    w = np.asarray(weights, dtype=np.float64)

    values = vmf_log_relative_density(
        query_xyz,
        train_xyz,
        w,
        kappa=kappa,
        alpha=alpha,
        batch_size=DEFAULT_BATCH_SIZE,
    )

    return {
        "width": int(width),
        "height": int(height),
        "lon0": float(lon0),
        "lat0": float(lat0),
        "dx": float(dx),
        "dy": float(dy),
        "unit": "log_relative_density",
        "values": [float(v) for v in values],
    }


def _count_revised(
    catalog: Catalog,
) -> tuple[int, int]:
    """Count origin-eligible train and final_train records revised at or after their cutoffs."""
    generated_ms = int(catalog.generated_ms)
    study_start = generated_ms - STUDY_DAYS * DAY_MS
    validation_start = generated_ms - VALIDATION_START_DAYS_AGO * DAY_MS
    test_start = generated_ms - TEST_START_DAYS_AGO * DAY_MS

    revised_train = 0
    revised_final = 0
    for event in catalog.events:
        t = event.time_ms
        if t < study_start or t >= test_start:
            continue
        if t < validation_start and event.updated_ms >= validation_start:
            revised_train += 1
        if event.updated_ms >= test_start:
            revised_final += 1
    return revised_train, revised_final


def run_orbit(
    catalog: Catalog,
    config: OrbitConfig,
    *,
    include_grid: bool = True,
) -> dict:
    """Execute the full ORBIT pipeline with independent train/final clustering."""
    splits = chronological_split(catalog, config.replay)
    train = splits["train"]
    validation = splits["validation"]
    final_train = splits["final_train"]
    test = splits["test"]

    revised_train_count, revised_final_train_count = _count_revised(catalog)

    if (
        len(train) < MIN_TRAIN_RECORDS
        or len(validation) < MIN_VALIDATION_RECORDS
        or len(test) < MIN_TEST_RECORDS
    ):
        return {
            "status": "insufficient_data",
            "message": "Bilimsel değerlendirme için yeterli gözlem yok.",
            "weights": config.weights,
            "replay": config.replay,
            "train_count": len(train),
            "validation_count": len(validation),
            "final_train_count": len(final_train),
            "test_count": len(test),
            "revised_train_count": revised_train_count,
            "revised_final_train_count": revised_final_train_count,
        }

    # 1. Cluster training A independently and compute weights (never sees B or C).
    train_weights = _cluster_weights(train, config.cluster, config.weights)

    # 2. Score all 22 candidates on validation B (never sees C).
    selection = select_hyperparameters(train, validation, train_weights)
    selected = selection["selected"]
    candidates = selection["candidates"]

    # 3. Recluster final training H independently and recompute weights (never sees C).
    final_weights = _cluster_weights(final_train, config.cluster, config.weights)

    # 4. Evaluate once on held-out test C.
    kappa_sel = float(selected["kappa"])
    alpha_sel = float(selected["alpha"])
    evaluation = evaluate_model(
        final_train,
        test,
        final_weights,
        kappa=kappa_sel,
        alpha=alpha_sel,
    )

    # 5. Optional spherical density raster from final training H.
    grid = (
        density_grid(
            final_train,
            final_weights,
            kappa=kappa_sel,
            alpha=alpha_sel,
            width=DEFAULT_RASTER_WIDTH,
            height=DEFAULT_RASTER_HEIGHT,
        )
        if include_grid
        else None
    )

    base_params: dict[str, Any] = {
        "weights": config.weights,
        "replay": config.replay,
        "cluster": {
            "eps_km": float(config.cluster.eps_km),
            "eps_hours": float(config.cluster.eps_hours),
            "min_samples": int(config.cluster.min_samples),
            "min_mag": float(config.cluster.min_mag),
        },
        "selected": dict(selected),
    }

    provenance: dict[str, dict[str, Any]] = {
        "test_ig": {
            "data_sources": ["SRC-01"],
            "method_sources": list(ORBIT_METHOD_SOURCES),
            "method_id": "vmf_kde_ig",
            "event_ids": [event.id for event in test],
            "snapshot_id": catalog.snapshot_id,
            "experiment_id": None,
            "parameters": base_params,
        },
        "selected": {
            "data_sources": ["SRC-01"],
            "method_sources": list(ORBIT_METHOD_SOURCES),
            "method_id": "vmf_kde_validation",
            "event_ids": [event.id for event in validation],
            "snapshot_id": catalog.snapshot_id,
            "experiment_id": None,
            "parameters": base_params,
        },
        "grid": {
            "data_sources": ["SRC-01"],
            "method_sources": list(ORBIT_METHOD_SOURCES),
            "method_id": "vmf_kde_raster",
            "event_ids": [event.id for event in final_train],
            "snapshot_id": catalog.snapshot_id,
            "experiment_id": None,
            "parameters": {
                **base_params,
                "width": DEFAULT_RASTER_WIDTH,
                "height": DEFAULT_RASTER_HEIGHT,
            },
        },
    }

    return {
        "weights": config.weights,
        "replay": config.replay,
        "train_count": len(train),
        "validation_count": len(validation),
        "final_train_count": len(final_train),
        "test_count": len(test),
        "revised_train_count": revised_train_count,
        "revised_final_train_count": revised_final_train_count,
        "selected": selected,
        "candidates": candidates,
        "test_ig": evaluation["test_ig"],
        "uniform_ig": 0,
        "contributions": evaluation["contributions"],
        "grid": grid,
        "provenance": provenance,
    }
