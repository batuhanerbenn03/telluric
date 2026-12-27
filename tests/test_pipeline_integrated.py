"""Tests for integrated multi-window rolling backtest pipeline engine."""

from __future__ import annotations

from pathlib import Path

from core.catalog import load_catalog
from engines.pipeline import run_integrated_pipeline


def test_integrated_pipeline_runs_cleanly_on_live_snapshot(data_dir: Path) -> None:
    cat = load_catalog(data_dir)
    res = run_integrated_pipeline(cat, budget=8, radius_km=250.0)

    assert res["snapshot_id"] == cat.snapshot_id
    assert res["event_count"] == len(cat.events)
    assert res["strata"]["cluster_count"] >= 1
    assert res["orbit"]["origin_test_ig"] is not None
    assert res["orbit"]["filtered_test_ig"] is not None
    assert res["aperture"]["group_greedy_test_total"] is not None

    rb = res["rolling_backtest"]
    assert rb["windows_total"] == 3
    assert len(rb["windows"]) == 3
    assert rb["windows_positive"] >= 1
    assert rb["mean_test_ig"] is not None
    assert rb["mean_multiplier"] is not None and rb["mean_multiplier"] > 0
