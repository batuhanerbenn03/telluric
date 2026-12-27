"""Mathematical invariants for engines/orbit.py per §7.2 + live snapshot test."""

from __future__ import annotations

import math

import numpy as np

from core.geometry import unit_vectors
from core.models import Catalog, ClusterConfig, OrbitConfig
from engines.orbit import (
    DAY_MS,
    chronological_split,
    density_grid,
    evaluate_model,
    run_orbit,
    select_hyperparameters,
    vmf_log_relative_density,
)
from tests.conftest import make_test_event


def test_kappa_zero_gives_exact_zero_log_relative_density() -> None:
    q = unit_vectors(np.array([0.0, 38.4, -45.0]), np.array([0.0, 27.1, 179.9]))
    t = unit_vectors(np.array([10.0]), np.array([20.0]))
    w = np.array([1.0], dtype=np.float64)
    out = vmf_log_relative_density(q, t, w, kappa=0.0, alpha=0.0)
    assert np.all(out == 0.0)

    out_mix = vmf_log_relative_density(q, t, w, kappa=0.0, alpha=0.2)
    assert np.all(out_mix == 0.0)


def test_single_kernel_at_center_matches_analytic() -> None:
    t = unit_vectors(np.array([38.4237]), np.array([27.1428]))
    w = np.array([1.0], dtype=np.float64)
    for kappa in (4.0, 16.0, 64.0):
        # Analytic q_kappa(center) = 4*pi * (kappa / (4*pi*sinh(kappa))) * exp(kappa)
        #                          = kappa * exp(kappa) / sinh(kappa) = 2*kappa / (1 - exp(-2*kappa))
        expected = math.log(2.0 * kappa) - math.log(-math.expm1(-2.0 * kappa))
        got = float(vmf_log_relative_density(t, t, w, kappa=kappa, alpha=0.0)[0])
        assert abs(got - expected) <= 1e-10


def test_large_kappa_16384_no_overflow() -> None:
    t = unit_vectors(np.array([0.0, 30.0]), np.array([0.0, 179.9]))
    q = unit_vectors(np.array([0.0, 0.0, 30.0, -90.0]), np.array([0.0, 180.0, -179.9, 0.0]))
    w = np.array([0.5, 0.5], dtype=np.float64)
    out = vmf_log_relative_density(q, t, w, kappa=16384.0, alpha=0.2)
    assert out.shape == (4,)
    assert np.all(np.isfinite(out))

    out_pure = vmf_log_relative_density(q, t, w, kappa=16384.0, alpha=0.0)
    assert np.all(np.isfinite(out_pure))


def test_spherical_quadrature_normalization_within_half_percent() -> None:
    # Single moderate-concentration kernel integrated over S^2 using area weights cos(lat)*dlat*dlon
    t = unit_vectors(np.array([25.0]), np.array([140.0]))
    w = np.array([1.0], dtype=np.float64)
    kappa = 16.0

    width, height = 720, 360
    dx_deg = 360.0 / width
    dy_deg = 180.0 / height
    lons = -180.0 + (np.arange(width) + 0.5) * dx_deg
    lats = -90.0 + (np.arange(height) + 0.5) * dy_deg
    lon_grid, lat_grid = np.meshgrid(lons, lats)

    q_xyz = unit_vectors(lat_grid.ravel(), lon_grid.ravel())
    log_q = vmf_log_relative_density(q_xyz, t, w, kappa=kappa, alpha=0.0, batch_size=4096)
    f_vals = np.exp(log_q) / (4.0 * math.pi)

    dlam = math.radians(dx_deg)
    dphi = math.radians(dy_deg)
    cell_area = np.cos(np.deg2rad(lat_grid.ravel())) * dphi * dlam
    integral = float(np.sum(f_vals * cell_area))
    assert abs(integral - 1.0) <= 0.005, f"Integrated density {integral} not within 0.5% of 1.0"


def test_22_candidates_and_uniform_baseline() -> None:
    train = tuple(
        make_test_event(f"t{i}", lat=10.0 + i * 0.2, lon=20.0, time_ms=i * 1000)
        for i in range(5)
    )
    val = tuple(
        make_test_event(f"v{i}", lat=10.1 + i * 0.2, lon=20.0, time_ms=10000 + i * 1000)
        for i in range(3)
    )
    w = np.full(len(train), 1.0 / len(train), dtype=np.float64)
    sel = select_hyperparameters(train, val, w)
    assert len(sel["candidates"]) == 22
    # Exactly one uniform candidate (kappa == 0)
    uniform_cands = [c for c in sel["candidates"] if c["kappa"] == 0]
    assert len(uniform_cands) == 1
    assert uniform_cands[0]["validation_ig"] == 0.0

    # Uniform evaluation returns exact 0
    ev = evaluate_model(train, val, w, kappa=0.0, alpha=0.0)
    assert ev["test_ig"] == 0.0
    assert ev["uniform_ig"] == 0


def test_insufficient_data_safeguard() -> None:
    events = tuple(
        make_test_event(f"s{i}", lat=0.0, lon=0.0, time_ms=i * 1000)
        for i in range(10)
    )
    cat = Catalog(snapshot_id="tiny", generated_ms=100 * DAY_MS, events=events, raw_count=10, excluded_count=0)
    res = run_orbit(cat, OrbitConfig(weights="group", replay="origin"), include_grid=False)
    assert res["status"] == "insufficient_data"
    assert res["message"] == "Bilimsel değerlendirme için yeterli gözlem yok."


def test_orbit_chronological_split_and_revision_filtering(live_catalog: Catalog) -> None:
    g = live_catalog.generated_ms
    study_start = g - 28 * DAY_MS
    val_start = g - 10 * DAY_MS
    test_start = g - 5 * DAY_MS

    origin = chronological_split(live_catalog, "origin")
    assert all(study_start <= e.time_ms < val_start for e in origin["train"])
    assert all(val_start <= e.time_ms < test_start for e in origin["validation"])
    assert all(test_start <= e.time_ms < g for e in origin["test"])
    assert all(study_start <= e.time_ms < test_start for e in origin["final_train"])

    # No overlap between A/B/C
    ids_a = {e.id for e in origin["train"]}
    ids_b = {e.id for e in origin["validation"]}
    ids_c = {e.id for e in origin["test"]}
    ids_h = {e.id for e in origin["final_train"]}
    assert ids_a.isdisjoint(ids_b)
    assert ids_a.isdisjoint(ids_c)
    assert ids_b.isdisjoint(ids_c)
    assert ids_h == (ids_a | ids_b)

    rev = chronological_split(live_catalog, "revision_filtered")
    assert all(e.updated_ms < val_start for e in rev["train"])
    assert all(e.updated_ms < test_start for e in rev["final_train"])
    assert len(rev["train"]) <= len(origin["train"])
    assert len(rev["final_train"]) <= len(origin["final_train"])


def test_orbit_live_snapshot_and_raster_invariants(live_catalog: Catalog) -> None:
    cfg = OrbitConfig(weights="group", replay="origin", cluster=ClusterConfig())
    r1 = run_orbit(live_catalog, cfg, include_grid=True)
    r2 = run_orbit(live_catalog, cfg, include_grid=False)

    assert len(r1["candidates"]) == 22
    assert r1["uniform_ig"] == 0
    assert math.isfinite(r1["test_ig"])
    assert abs(r1["test_ig"] - r2["test_ig"]) <= 1e-10
    assert len(r1["contributions"]) == r1["test_count"]

    grid = r1["grid"]
    assert grid is not None
    assert grid["width"] == 360
    assert grid["height"] == 180
    assert len(grid["values"]) == 64_800
    assert np.all(np.isfinite(np.asarray(grid["values"], dtype=np.float64)))
