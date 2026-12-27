"""Mathematical invariants for engines/aperture.py per §7.2 + live snapshot test."""

from __future__ import annotations

import math

import numpy as np

from core.models import ApertureConfig, Catalog, ClusterConfig, OrbitConfig
from engines.aperture import (
    build_coverage_masks,
    density_baseline,
    exact_small_instance,
    greedy_maximum_coverage,
    run_aperture,
)


def test_greedy_approximation_bound_and_exact_benchmark() -> None:
    # Deterministic small instances verifying greedy <= OPT and greedy >= (1 - 1/e) * OPT
    instances = [
        ([0b00111, 0b01100, 0b11000, 0b00001], 2),
        ([0b111100, 0b001111, 0b110000, 0b000011, 0b010101], 2),
        ([0b11110000, 0b00001111, 0b11111100, 0b00000011], 2),
        ([0b100000, 0b010000, 0b001110, 0b000111, 0b110000], 3),
        ([0b111, 0b111, 0b100, 0b010, 0b001], 3),
    ]
    e_bound = 1.0 - 1.0 / math.e

    for masks, budget in instances:
        prio = np.zeros(len(masks), dtype=np.float64)
        greedy = greedy_maximum_coverage(masks, prio, budget)
        exact = exact_small_instance(masks, budget)
        assert exact is not None
        opt = exact["exact_optimum"]
        cov = greedy["covered_count"]

        assert cov <= opt
        assert cov >= e_bound * opt - 1e-12
        assert len(greedy["selected_indices"]) <= budget
        assert len(greedy["selected_indices"]) == len(set(greedy["selected_indices"]))
        assert sum(greedy["marginal_gains"]) == cov
        # Marginal gains are nonnegative and nonincreasing
        gains = greedy["marginal_gains"]
        assert all(g >= 0 for g in gains)
        assert gains == sorted(gains, reverse=True)


def test_increasing_budget_never_decreases_coverage() -> None:
    masks = [0b111000, 0b001110, 0b100001, 0b010010, 0b000101]
    prio = np.array([1.0, 0.9, 0.8, 0.7, 0.6], dtype=np.float64)
    prev = 0
    for k in range(1, 6):
        res = greedy_maximum_coverage(masks, prio, k)
        assert res["covered_count"] >= prev
        prev = res["covered_count"]


def test_empty_target_set_returns_empty_result() -> None:
    masks, total = build_coverage_masks(np.empty((0, 0), dtype=np.float64), np.empty((0,), dtype=np.int64), 250.0)
    assert masks == []
    assert total == 0
    greedy = greedy_maximum_coverage([], np.empty((0,), dtype=np.float64), 5)
    assert greedy["selected_indices"] == []
    assert greedy["covered_count"] == 0


def test_aperture_live_snapshot_invariants(live_catalog: Catalog) -> None:
    orbit_cfg = OrbitConfig(weights="group", replay="origin", cluster=ClusterConfig())
    ap_cfg = ApertureConfig(budget=8, radius_km=250.0, target_mode="group")
    res = run_aperture(live_catalog, orbit_cfg, ap_cfg)

    greedy = res["greedy"]
    baseline = res["baseline"]

    assert len(greedy["selected"]) <= ap_cfg.budget
    assert len(baseline["selected"]) <= ap_cfg.budget

    # Duplicate candidate IDs: zero
    g_ids = [s["event_id"] for s in greedy["selected"]]
    b_ids = [s["event_id"] for s in baseline["selected"]]
    assert len(g_ids) == len(set(g_ids))
    assert len(b_ids) == len(set(b_ids))

    # All selected centers come from final_train (NOT test C)
    from engines.orbit import chronological_split
    splits = chronological_split(live_catalog, "origin")
    train_ids = {e.id for e in splits["final_train"]}
    test_ids = {e.id for e in splits["test"]}
    assert set(g_ids).issubset(train_ids)
    assert set(b_ids).issubset(train_ids)
    assert set(g_ids).isdisjoint(test_ids)

    # Marginal gains invariants
    gains = [s["marginal_gain"] for s in greedy["selected"]]
    assert all(g >= 0 for g in gains)
    assert gains == sorted(gains, reverse=True)
    assert sum(gains) == greedy["training_covered"]

    # Coverage fractions in [0, 1]
    assert 0.0 <= greedy["training_fraction"] <= 1.0
    assert 0.0 <= greedy["test_fraction"] <= 1.0
    assert 0.0 <= baseline["training_fraction"] <= 1.0
    assert 0.0 <= baseline["test_fraction"] <= 1.0

    # Greedy must cover >= density baseline on the in-sample objective
    assert greedy["training_covered"] >= baseline["training_covered"]
