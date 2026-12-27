"""Mathematical invariants for engines/strata.py per §7.2 + live snapshot test."""

from __future__ import annotations

import math

import numpy as np

from core.models import Catalog, ClusterConfig
from engines.orbit import chronological_split
from engines.strata import build_neighborhoods, expand_clusters, group_identifiers, run_strata, sample_weights
from tests.conftest import HOUR_MS, make_test_event


def test_single_isolated_event_is_noise() -> None:
    ev = make_test_event("solo", lat=38.0, lon=27.0, time_ms=0)
    res = run_strata((ev,), ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=2))
    assert res["event_count"] == 1
    assert res["cluster_count"] == 0
    assert res["core_count"] == 0
    assert res["border_count"] == 0
    assert res["noise_count"] == 1
    assert res["group_count"] == 1
    assert res["members"][0]["cluster_id"] is None
    assert res["members"][0]["role"] == "noise"


def test_four_colocated_events_form_one_cluster() -> None:
    events = tuple(
        make_test_event(f"e{i}", lat=10.0, lon=20.0, time_ms=i * HOUR_MS)
        for i in range(4)
    )
    res = run_strata(events, ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=4))
    assert res["cluster_count"] == 1
    assert res["core_count"] == 4
    assert res["border_count"] == 0
    assert res["noise_count"] == 0
    assert res["group_count"] == 1
    assert res["clusters"][0]["cluster_id"] == "C0001"
    assert res["clusters"][0]["duration_hours"] == 3.0


def test_temporal_and_spatial_boundary_conditions() -> None:
    # Exact temporal boundary (48h) included; 48h + 1ms excluded
    e0 = make_test_event("e0", lat=0.0, lon=0.0, time_ms=0)
    e_exact = make_test_event("e_exact", lat=0.0, lon=0.0, time_ms=48 * HOUR_MS)
    e_over = make_test_event("e_over", lat=0.0, lon=0.0, time_ms=48 * HOUR_MS + 1)

    _, nbrs = build_neighborhoods((e0, e_exact, e_over), ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=2))
    assert bool(nbrs[0, 1]) is True
    assert bool(nbrs[0, 2]) is False

    # Exact spatial boundary included
    dist_km = 111.19492664455873  # 1 deg at equator
    s0 = make_test_event("s0", lat=0.0, lon=0.0, time_ms=0)
    s_exact = make_test_event("s_exact", lat=0.0, lon=1.0, time_ms=0)
    _, nbrs_exact = build_neighborhoods((s0, s_exact), ClusterConfig(eps_km=dist_km, eps_hours=1.0, min_samples=2))
    assert bool(nbrs_exact[0, 1]) is True


def test_dateline_clustering_connects_neighbors() -> None:
    events = (
        make_test_event("w1", lat=0.0, lon=179.9, time_ms=0),
        make_test_event("w2", lat=0.0, lon=179.95, time_ms=HOUR_MS),
        make_test_event("e1", lat=0.0, lon=-179.95, time_ms=2 * HOUR_MS),
        make_test_event("e2", lat=0.0, lon=-179.9, time_ms=3 * HOUR_MS),
    )
    res = run_strata(events, ClusterConfig(eps_km=50.0, eps_hours=24.0, min_samples=4))
    assert res["cluster_count"] == 1
    assert res["core_count"] == 4


def test_all_noise_singleton_groups_and_weight_sums() -> None:
    events = (
        make_test_event("a", lat=0.0, lon=0.0, time_ms=0),
        make_test_event("b", lat=50.0, lon=50.0, time_ms=0),
        make_test_event("c", lat=-50.0, lon=-50.0, time_ms=0),
    )
    res = run_strata(events, ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=4))
    assert res["noise_count"] == 3
    assert res["group_count"] == 3
    group_ids = [m["group_id"] for m in res["members"]]
    assert len(set(group_ids)) == 3
    ew_sum = sum(m["event_weight"] for m in res["members"])
    gw_sum = sum(m["group_weight"] for m in res["members"])
    assert abs(ew_sum - 1.0) < 1e-12
    assert abs(gw_sum - 1.0) < 1e-12


def test_determinism_and_permutation_invariance() -> None:
    events = (
        make_test_event("e1", lat=10.0, lon=10.0, time_ms=1000),
        make_test_event("e2", lat=10.1, lon=10.0, time_ms=2000),
        make_test_event("e3", lat=10.0, lon=10.1, time_ms=3000),
        make_test_event("e4", lat=10.05, lon=10.05, time_ms=4000),
        make_test_event("e5", lat=10.8, lon=10.0, time_ms=5000),
        make_test_event("e6", lat=-40.0, lon=120.0, time_ms=6000),
    )
    cfg = ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=4)
    r1 = run_strata(events, cfg)
    r2 = run_strata(events, cfg)
    r_perm = run_strata(tuple(reversed(events)), cfg)
    assert r1 == r2
    assert r1 == r_perm


def test_strata_live_snapshot_invariants(live_catalog: Catalog) -> None:
    splits = chronological_split(live_catalog, "origin")
    final_train = splits["final_train"]
    res = run_strata(final_train, ClusterConfig(eps_km=100.0, eps_hours=48.0, min_samples=4))

    assert res["event_count"] == len(final_train)
    assert res["core_count"] + res["border_count"] + res["noise_count"] == res["event_count"]
    assert res["group_count"] == res["cluster_count"] + res["noise_count"]
    assert len(res["members"]) == res["event_count"]

    # Every event classified exactly once
    member_ids = [m["event_id"] for m in res["members"]]
    assert len(member_ids) == len(set(member_ids))

    # Weights sum to 1 within 1e-12
    assert abs(sum(m["event_weight"] for m in res["members"]) - 1.0) < 1e-12
    assert abs(sum(m["group_weight"] for m in res["members"]) - 1.0) < 1e-12

    # Every cluster has valid representative belonging to its member list
    for cl in res["clusters"]:
        assert cl["representative_event_id"] in cl["event_ids"]
        assert cl["core_count"] + cl["border_count"] == cl["count"]
        assert cl["duration_hours"] >= 0.0
        assert math.isfinite(cl["max_mag"])
