"""Integrated TELLURIC end-to-end pipeline & 3-window rolling longitudinal backtest.

Pure Python + NumPy. Zero synthetic observations, zero data leakage.
"""

from __future__ import annotations

import math
from typing import Any

from core.catalog import filter_events
from core.models import ApertureConfig, Catalog, ClusterConfig, OrbitConfig
from engines.aperture import run_aperture
from engines.orbit import evaluate_model, run_orbit
from engines.strata import build_neighborhoods, expand_clusters, run_strata, sample_weights

DAY_MS = 86_400_000


def _rolling_window_eval(
    catalog: Catalog,
    cluster_cfg: ClusterConfig,
    *,
    train_start_days: int,
    test_start_days: int,
    test_end_days: int,
    kappa: float,
    alpha: float,
    weights_mode: str = "group",
) -> dict[str, Any]:
    """Evaluate a strictly chronological train -> test slice with zero leakage."""
    g = catalog.generated_ms
    train = filter_events(
        catalog,
        start_ms=g - train_start_days * DAY_MS,
        end_ms=g - test_start_days * DAY_MS,
        min_mag=cluster_cfg.min_mag,
    )
    test = filter_events(
        catalog,
        start_ms=g - test_start_days * DAY_MS,
        end_ms=g - test_end_days * DAY_MS,
        min_mag=cluster_cfg.min_mag,
    )
    label = f"[G-{test_start_days}g, G-{test_end_days}g)"
    if len(train) < 20 or len(test) < 5:
        return {
            "window_label": label,
            "train_count": len(train),
            "test_count": len(test),
            "status": "insufficient_data",
            "test_ig": None,
            "multiplier": None,
        }

    train_sorted = tuple(sorted(train, key=lambda e: (e.time_ms, e.id)))
    test_sorted = tuple(sorted(test, key=lambda e: (e.time_ms, e.id)))
    _, nbrs = build_neighborhoods(train_sorted, cluster_cfg)
    labels, _ = expand_clusters(nbrs, cluster_cfg.min_samples)
    w = sample_weights(labels, weights_mode)

    ev = evaluate_model(train_sorted, test_sorted, w, kappa=kappa, alpha=alpha)
    ig = float(ev["test_ig"])
    mult = float(math.exp(max(-20.0, min(20.0, ig))))
    return {
        "window_label": label,
        "train_count": len(train_sorted),
        "test_count": len(test_sorted),
        "status": "ready",
        "kappa": kappa,
        "alpha": alpha,
        "test_ig": round(ig, 6),
        "multiplier": round(mult, 3),
    }


def run_integrated_pipeline(
    catalog: Catalog,
    *,
    cluster_cfg: ClusterConfig | None = None,
    budget: int = 8,
    radius_km: float = 250.0,
) -> dict[str, Any]:
    """Run STRATA -> ORBIT (origin vs revision_filtered) -> APERTURE (group vs event) + 3-window backtest."""
    c_cfg = cluster_cfg or ClusterConfig()
    strata_res = run_strata(catalog.events, c_cfg)

    orbit_origin = run_orbit(
        catalog,
        OrbitConfig(weights="group", replay="origin", cluster=c_cfg),
        include_grid=False,
    )
    orbit_filtered = run_orbit(
        catalog,
        OrbitConfig(weights="group", replay="revision_filtered", cluster=c_cfg),
        include_grid=False,
    )

    aperture_group = run_aperture(
        catalog,
        OrbitConfig(weights="group", replay="origin", cluster=c_cfg),
        ApertureConfig(budget=budget, radius_km=radius_km, target_mode="group"),
    )
    aperture_event = run_aperture(
        catalog,
        OrbitConfig(weights="event", replay="origin", cluster=c_cfg),
        ApertureConfig(budget=budget, radius_km=radius_km, target_mode="event"),
    )

    selected = orbit_origin.get("selected") or {"kappa": 1024.0, "alpha": 0.2}
    sel_k = float(selected.get("kappa", 1024.0))
    sel_a = float(selected.get("alpha", 0.2))

    # 3 independent non-overlapping 5-day chronological test windows
    rolling = [
        _rolling_window_eval(
            catalog, c_cfg, train_start_days=28, test_start_days=15, test_end_days=10,
            kappa=sel_k, alpha=sel_a, weights_mode="group",
        ),
        _rolling_window_eval(
            catalog, c_cfg, train_start_days=28, test_start_days=10, test_end_days=5,
            kappa=sel_k, alpha=sel_a, weights_mode="group",
        ),
        _rolling_window_eval(
            catalog, c_cfg, train_start_days=28, test_start_days=5, test_end_days=0,
            kappa=sel_k, alpha=sel_a, weights_mode="group",
        ),
    ]

    valid_igs = [w["test_ig"] for w in rolling if w["status"] == "ready" and w["test_ig"] is not None]
    mean_ig = round(sum(valid_igs) / len(valid_igs), 6) if valid_igs else None
    mean_mult = round(math.exp(max(-20.0, min(20.0, mean_ig))), 3) if mean_ig is not None else None

    origin_ig = orbit_origin.get("test_ig")
    filtered_ig = orbit_filtered.get("test_ig")
    revision_delta = (
        round(float(filtered_ig) - float(origin_ig), 6)
        if origin_ig is not None and filtered_ig is not None
        else None
    )

    return {
        "snapshot_id": catalog.snapshot_id,
        "generated_ms": catalog.generated_ms,
        "event_count": len(catalog.events),
        "strata": {
            "cluster_count": strata_res["cluster_count"],
            "group_count": strata_res["group_count"],
            "core_count": strata_res["core_count"],
            "noise_count": strata_res["noise_count"],
        },
        "orbit": {
            "origin_test_ig": origin_ig,
            "origin_multiplier": round(math.exp(float(origin_ig)), 3) if origin_ig is not None else None,
            "filtered_test_ig": filtered_ig,
            "filtered_multiplier": round(math.exp(float(filtered_ig)), 3) if filtered_ig is not None else None,
            "revision_bias_delta": revision_delta,
            "revised_final_train_count": orbit_filtered.get("revised_final_train_count", 0),
            "selected_kappa": sel_k,
            "selected_alpha": sel_a,
        },
        "aperture": {
            "budget": budget,
            "radius_km": radius_km,
            "group_greedy_test_covered": aperture_group.get("greedy", {}).get("test_covered"),
            "group_greedy_test_total": aperture_group.get("greedy", {}).get("test_total"),
            "group_baseline_test_covered": aperture_group.get("baseline", {}).get("test_covered"),
            "event_greedy_test_covered": aperture_event.get("greedy", {}).get("test_covered"),
            "event_greedy_test_total": aperture_event.get("greedy", {}).get("test_total"),
        },
        "rolling_backtest": {
            "windows": rolling,
            "windows_total": len(rolling),
            "windows_positive": sum(1 for v in valid_igs if v > 0),
            "mean_test_ig": mean_ig,
            "min_test_ig": round(min(valid_igs), 6) if valid_igs else None,
            "max_test_ig": round(max(valid_igs), 6) if valid_igs else None,
            "mean_multiplier": mean_mult,
        },
        "provenance": {
            "data_sources": ["SRC-01"],
            "method_sources": ["SRC-11", "SRC-12", "SRC-13", "SRC-14", "SRC-15", "SRC-18", "SRC-19", "SRC-20", "SRC-21"],
        },
    }
