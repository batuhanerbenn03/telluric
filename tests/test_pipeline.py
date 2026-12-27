"""End-to-end pipeline verification: STRATA -> ORBIT -> APERTURE on real SRC-01 snapshot."""

from __future__ import annotations

import math

from core.models import ApertureConfig, Catalog, ClusterConfig, OrbitConfig
from engines.aperture import run_aperture
from engines.orbit import chronological_split, run_orbit
from engines.strata import run_strata


def test_end_to_end_pipeline_on_live_snapshot(live_catalog: Catalog) -> None:
    cluster_cfg = ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=4, min_mag=4.5)
    splits_origin = chronological_split(live_catalog, "origin")
    splits_rev = chronological_split(live_catalog, "revision_filtered")

    # 1. STRATA on final_train H
    strata_h = run_strata(splits_origin["final_train"], cluster_cfg)
    assert strata_h["core_count"] + strata_h["border_count"] + strata_h["noise_count"] == strata_h["event_count"]

    # 2. ORBIT (group vs event, origin vs revision_filtered)
    orbit_group_orig = run_orbit(
        live_catalog,
        OrbitConfig(weights="group", replay="origin", cluster=cluster_cfg),
        include_grid=False,
    )
    orbit_event_orig = run_orbit(
        live_catalog,
        OrbitConfig(weights="event", replay="origin", cluster=cluster_cfg),
        include_grid=False,
    )
    orbit_group_rev = run_orbit(
        live_catalog,
        OrbitConfig(weights="group", replay="revision_filtered", cluster=cluster_cfg),
        include_grid=False,
    )

    for res in (orbit_group_orig, orbit_event_orig, orbit_group_rev):
        assert len(res["candidates"]) == 22
        assert math.isfinite(res["test_ig"])
        assert res["uniform_ig"] == 0

    assert len(splits_rev["final_train"]) <= len(splits_origin["final_train"])

    # 3. APERTURE (group vs event)
    ap_group = run_aperture(
        live_catalog,
        OrbitConfig(weights="group", replay="origin", cluster=cluster_cfg),
        ApertureConfig(budget=8, radius_km=250.0, target_mode="group"),
    )
    ap_event = run_aperture(
        live_catalog,
        OrbitConfig(weights="event", replay="origin", cluster=cluster_cfg),
        ApertureConfig(budget=8, radius_km=250.0, target_mode="event"),
    )

    assert ap_group["greedy"]["training_covered"] >= ap_group["baseline"]["training_covered"]
    assert ap_event["greedy"]["training_covered"] >= ap_event["baseline"]["training_covered"]
    assert ap_group["greedy"]["training_total"] == strata_h["group_count"]
    assert ap_event["greedy"]["training_total"] == strata_h["event_count"]
