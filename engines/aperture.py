"""APERTURE — Budget-Constrained Planetary Observation Planning.

Implements deterministic greedy maximum coverage using arbitrary-precision
Python integer bitsets, an in-sample ORBIT density baseline over the identical
candidate universe, exact small-instance enumeration when combinations do not
exceed ``combination_limit``, and independent held-out evaluation on test events.

Pure Python + NumPy only.
"""

from __future__ import annotations

import itertools
import math
from typing import Any

import numpy as np

from core.geometry import cross_distance_km, unit_vectors
from core.models import ApertureConfig, Catalog, Event, OrbitConfig
from engines.orbit import (
    chronological_split,
    select_hyperparameters,
    vmf_log_relative_density,
)
from engines.strata import (
    build_neighborhoods,
    expand_clusters,
    group_identifiers,
    sample_weights,
)

EXACT_COMBINATION_LIMIT = 200_000
MIN_TRAIN_EVENTS = 50
MIN_VALIDATION_EVENTS = 10
MIN_TEST_EVENTS = 10


def _sort_events(events: tuple[Event, ...]) -> tuple[Event, ...]:
    """Return events deterministically sorted ascending by (time_ms, id)."""
    return tuple(sorted(events, key=lambda event: (event.time_ms, event.id)))


def _approximation_lower_bound(budget: int) -> float:
    """Compute the standard unweighted greedy guarantee 1 - (1 - 1/K)^K."""
    if budget <= 0:
        return 0.0
    return float(1.0 - (1.0 - 1.0 / budget) ** budget)


def _validate_finite_nonnegative(value: float, name: str) -> float:
    result = float(value)
    if not math.isfinite(result) or result < 0.0:
        raise ValueError(f"{name} must be finite and nonnegative, got {value!r}")
    return result


def build_coverage_masks(
    distances_km: np.ndarray,
    group_ids: np.ndarray,
    radius_km: float,
) -> tuple[list[int], int]:
    """Build arbitrary-precision integer bitset coverage masks for each candidate.

    Parameters
    ----------
    distances_km:
        Float64 matrix of shape ``[C, N]`` containing epicentral distances in
        kilometers from candidate ``j`` to target event ``i``.
    group_ids:
        Integer array of length ``N`` assigning each target event to a group.
    radius_km:
        Inclusive circular coverage window radius in kilometers.

    Returns
    -------
    tuple[list[int], int]
        ``(masks, total_groups)`` where ``masks[j]`` has bit ``g`` set iff at
        least one event belonging to dense group ``g`` lies within ``radius_km``
        of candidate ``j``.
    """
    radius = _validate_finite_nonnegative(radius_km, "radius_km")
    dist = np.asarray(distances_km, dtype=np.float64)
    groups = np.asarray(group_ids, dtype=np.int64)

    if dist.ndim != 2:
        raise ValueError(f"distances_km must be 2D, got shape {dist.shape}")
    if groups.ndim != 1:
        raise ValueError(f"group_ids must be 1D, got shape {groups.shape}")
    if dist.shape[1] != groups.shape[0]:
        raise ValueError(
            f"distances_km columns ({dist.shape[1]}) must match group_ids length ({groups.shape[0]})"
        )
    if dist.shape[0] == 0 or groups.shape[0] == 0:
        return [], 0
    if not np.all(np.isfinite(dist)):
        raise ValueError("distances_km must contain only finite values")

    unique_groups, inverse = np.unique(groups, return_inverse=True)
    total_groups = int(unique_groups.size)
    group_bits = [1 << int(g) for g in inverse]

    masks: list[int] = []
    for row in dist:
        covered_indices = np.flatnonzero(row <= radius)
        mask = 0
        for idx in covered_indices:
            mask |= group_bits[int(idx)]
        masks.append(mask)

    return masks, total_groups


def greedy_maximum_coverage(
    masks: list[int],
    priorities: np.ndarray,
    budget: int,
) -> dict:
    """Select up to ``budget`` candidates maximizing marginal bitset coverage.

    Tie-breaking order (assuming candidates are pre-sorted by ``(time_ms, id)``):
    1. Higher marginal gain ``(mask & ~covered).bit_count()``.
    2. Higher ``priorities[j]`` (ORBIT density at candidate location).
    3. Earlier candidate index (earlier origin time, then smaller event ID).

    Stops when ``budget`` candidates are selected, candidates are exhausted, or
    the best remaining marginal gain is zero.
    """
    n_candidates = len(masks)
    prio = np.asarray(priorities, dtype=np.float64)
    if prio.ndim != 1 or prio.shape[0] != n_candidates:
        raise ValueError(
            f"priorities length ({prio.shape}) must match masks length ({n_candidates})"
        )
    if not np.all(np.isfinite(prio)):
        raise ValueError("priorities must contain only finite values")

    k = max(0, int(budget))
    if k == 0 or n_candidates == 0:
        return {
            "selected_indices": [],
            "marginal_gains": [],
            "cumulative_gains": [],
            "covered_mask": 0,
            "covered_count": 0,
        }

    covered = 0
    selected: list[int] = []
    marginal_gains: list[int] = []
    cumulative_gains: list[int] = []
    used = [False] * n_candidates

    for _ in range(min(k, n_candidates)):
        best_idx = -1
        best_gain = 0
        best_priority = -math.inf

        for idx in range(n_candidates):
            if used[idx]:
                continue
            gain = (masks[idx] & ~covered).bit_count()
            if gain <= 0:
                continue
            candidate_priority = float(prio[idx])
            if (
                gain > best_gain
                or (gain == best_gain and candidate_priority > best_priority)
            ):
                best_gain = gain
                best_priority = candidate_priority
                best_idx = idx

        if best_idx < 0 or best_gain <= 0:
            break

        used[best_idx] = True
        covered |= masks[best_idx]
        selected.append(best_idx)
        marginal_gains.append(int(best_gain))
        cumulative_gains.append(int(covered.bit_count()))

    return {
        "selected_indices": selected,
        "marginal_gains": marginal_gains,
        "cumulative_gains": cumulative_gains,
        "covered_mask": covered,
        "covered_count": int(covered.bit_count()),
    }


def density_baseline(
    masks: list[int],
    priorities: np.ndarray,
    budget: int,
) -> dict:
    """Select the top ``budget`` candidates by density priority without overlap control.

    Uses the identical candidate universe, bitset masks, and tie-breaking rule
    (higher priority, then earlier candidate index) as greedy maximum coverage.
    """
    n_candidates = len(masks)
    prio = np.asarray(priorities, dtype=np.float64)
    if prio.ndim != 1 or prio.shape[0] != n_candidates:
        raise ValueError(
            f"priorities length ({prio.shape}) must match masks length ({n_candidates})"
        )
    if not np.all(np.isfinite(prio)):
        raise ValueError("priorities must contain only finite values")

    k = min(max(0, int(budget)), n_candidates)
    if k == 0 or n_candidates == 0:
        return {
            "selected_indices": [],
            "marginal_gains": [],
            "cumulative_gains": [],
            "covered_mask": 0,
            "covered_count": 0,
        }

    ranked_indices = sorted(
        range(n_candidates),
        key=lambda idx: (-float(prio[idx]), idx),
    )[:k]

    covered = 0
    marginal_gains: list[int] = []
    cumulative_gains: list[int] = []
    for idx in ranked_indices:
        gain = (masks[idx] & ~covered).bit_count()
        covered |= masks[idx]
        marginal_gains.append(int(gain))
        cumulative_gains.append(int(covered.bit_count()))

    return {
        "selected_indices": ranked_indices,
        "marginal_gains": marginal_gains,
        "cumulative_gains": cumulative_gains,
        "covered_mask": covered,
        "covered_count": int(covered.bit_count()),
    }


def exact_small_instance(
    masks: list[int],
    budget: int,
    *,
    combination_limit: int = EXACT_COMBINATION_LIMIT,
) -> dict | None:
    """Exhaustively compute the globally optimal coverage when tractable.

    Returns ``None`` if ``math.comb(len(masks), min(budget, len(masks)))``
    exceeds ``combination_limit``.
    """
    if combination_limit < 0:
        raise ValueError(f"combination_limit must be nonnegative, got {combination_limit!r}")

    n_candidates = len(masks)
    k = min(max(0, int(budget)), n_candidates)
    total_combinations = math.comb(n_candidates, k)
    if total_combinations > combination_limit:
        return None

    if k == 0 or n_candidates == 0:
        return {
            "exact_optimum": 0,
            "best_indices": [],
            "combinations_evaluated": int(total_combinations),
        }

    best_count = -1
    best_combo: tuple[int, ...] = ()
    for combo in itertools.combinations(range(n_candidates), k):
        union_mask = 0
        for idx in combo:
            union_mask |= masks[idx]
        count = union_mask.bit_count()
        if count > best_count:
            best_count = count
            best_combo = combo

    return {
        "exact_optimum": int(best_count),
        "best_indices": list(best_combo),
        "combinations_evaluated": int(total_combinations),
    }


def evaluate_heldout_coverage(
    centers: tuple[Event, ...],
    test: tuple[Event, ...],
    radius_km: float,
) -> dict:
    """Evaluate how many held-out test events fall within ``radius_km`` of any center."""
    radius = _validate_finite_nonnegative(radius_km, "radius_km")
    test_total = len(test)
    if test_total == 0:
        return {
            "test_covered": 0,
            "test_total": 0,
            "test_fraction": 0.0,
            "covered_test_ids": [],
        }

    if len(centers) == 0:
        return {
            "test_covered": 0,
            "test_total": test_total,
            "test_fraction": 0.0,
            "covered_test_ids": [],
        }

    test_lat = np.array([event.lat for event in test], dtype=np.float64)
    test_lon = np.array([event.lon for event in test], dtype=np.float64)
    center_lat = np.array([event.lat for event in centers], dtype=np.float64)
    center_lon = np.array([event.lon for event in centers], dtype=np.float64)

    distances = cross_distance_km(test_lat, test_lon, center_lat, center_lon)
    min_distances = np.min(distances, axis=1)
    covered_flags = min_distances <= radius

    covered_test_ids = [
        event.id for event, is_covered in zip(test, covered_flags) if bool(is_covered)
    ]
    test_covered = len(covered_test_ids)

    return {
        "test_covered": test_covered,
        "test_total": test_total,
        "test_fraction": float(test_covered / test_total),
        "covered_test_ids": covered_test_ids,
    }


def _build_window_selections(
    candidates: tuple[Event, ...],
    strategy_result: dict[str, Any],
) -> list[dict[str, Any]]:
    selections: list[dict[str, Any]] = []
    for order, (idx, marginal_gain, cumulative_gain) in enumerate(
        zip(
            strategy_result["selected_indices"],
            strategy_result["marginal_gains"],
            strategy_result["cumulative_gains"],
        ),
        start=1,
    ):
        event = candidates[int(idx)]
        selections.append(
            {
                "order": order,
                "event_id": event.id,
                "lat": float(event.lat),
                "lon": float(event.lon),
                "marginal_gain": int(marginal_gain),
                "cumulative_gain": int(cumulative_gain),
            }
        )
    return selections


def _format_strategy(
    candidates: tuple[Event, ...],
    strategy_result: dict[str, Any],
    total_targets: int,
    test_events: tuple[Event, ...],
    radius_km: float,
) -> dict[str, Any]:
    selected_events = tuple(candidates[int(idx)] for idx in strategy_result["selected_indices"])
    heldout = evaluate_heldout_coverage(selected_events, test_events, radius_km)
    training_covered = int(strategy_result["covered_count"])
    training_total = int(total_targets)
    training_fraction = float(training_covered / training_total) if training_total > 0 else 0.0

    return {
        "selected": _build_window_selections(candidates, strategy_result),
        "training_covered": training_covered,
        "training_total": training_total,
        "training_fraction": training_fraction,
        "test_covered": int(heldout["test_covered"]),
        "test_total": int(heldout["test_total"]),
        "test_fraction": float(heldout["test_fraction"]),
        "covered_test_ids": list(heldout["covered_test_ids"]),
    }


def _extract_selected_hyperparameters(selection_output: dict[str, Any]) -> tuple[float, float]:
    """Extract (kappa, alpha) from ORBIT select_hyperparameters output."""
    selected = (
        selection_output["selected"]
        if "selected" in selection_output and isinstance(selection_output["selected"], dict)
        else selection_output
    )
    return float(selected["kappa"]), float(selected["alpha"])


def _build_provenance(
    snapshot_id: str,
    final_train: tuple[Event, ...],
    test: tuple[Event, ...],
    greedy_strategy: dict[str, Any],
    baseline_strategy: dict[str, Any],
    parameters: dict[str, Any],
) -> dict[str, dict[str, Any]]:
    train_ids = [event.id for event in final_train]
    test_ids = [event.id for event in test]
    greedy_ids = [item["event_id"] for item in greedy_strategy["selected"]]
    baseline_ids = [item["event_id"] for item in baseline_strategy["selected"]]

    def ref(
        method_id: str,
        method_sources: list[str],
        event_ids: list[str],
    ) -> dict[str, Any]:
        return {
            "data_sources": ["SRC-01"],
            "method_sources": method_sources,
            "method_id": method_id,
            "event_ids": event_ids,
            "snapshot_id": snapshot_id,
            "experiment_id": None,
            "parameters": parameters,
        }

    return {
        "greedy": ref("aperture_greedy_max_coverage", ["SRC-11", "SRC-21"], greedy_ids),
        "baseline": ref(
            "aperture_in_sample_density_baseline",
            ["SRC-11", "SRC-14", "SRC-21"],
            baseline_ids,
        ),
        "approximation_lower_bound": ref("aperture_greedy_bound", ["SRC-21"], []),
        "exact_benchmark": ref("aperture_exact_enumeration", ["SRC-21"], train_ids),
        "heldout_evaluation": ref(
            "aperture_heldout_coverage",
            ["SRC-11", "SRC-19", "SRC-21"],
            test_ids,
        ),
    }


def run_aperture(
    catalog: Catalog,
    orbit_config: OrbitConfig,
    config: ApertureConfig,
) -> dict:
    """Run the complete APERTURE optimization and evaluation pipeline.

    Uses ORBIT's chronological split (train A, validation B, final training H,
    held-out test C), selects ORBIT hyperparameters on A/B without touching C,
    clusters final training H independently, computes in-sample ORBIT densities
    as tie-break and baseline priorities, solves greedy maximum coverage and
    the density baseline over the identical candidate universe H, optionally
    runs exact small-instance enumeration, and evaluates both strategies once on
    held-out test C.
    """
    budget = int(config.budget)
    radius_km = _validate_finite_nonnegative(config.radius_km, "radius_km")
    if budget <= 0:
        raise ValueError(f"budget must be positive, got {config.budget!r}")
    if config.target_mode not in ("event", "group"):
        raise ValueError(f"Unsupported target_mode: {config.target_mode!r}")

    split = chronological_split(catalog, orbit_config.replay)
    train = _sort_events(split["train"])
    validation = _sort_events(split["validation"])
    final_train = _sort_events(split["final_train"])
    test = _sort_events(split["test"])

    if (
        len(train) < MIN_TRAIN_EVENTS
        or len(validation) < MIN_VALIDATION_EVENTS
        or len(test) < MIN_TEST_EVENTS
        or len(final_train) == 0
    ):
        return {
            "status": "insufficient_data",
            "message": "Bilimsel değerlendirme için yeterli gözlem yok.",
        }

    # Step 1: Independent STRATA clustering on training A to select ORBIT (kappa, alpha).
    _, train_neighbors = build_neighborhoods(train, orbit_config.cluster)
    train_labels, _ = expand_clusters(train_neighbors, orbit_config.cluster.min_samples)
    train_weights = sample_weights(train_labels, orbit_config.weights)
    hp_selection = select_hyperparameters(train, validation, train_weights)
    kappa, alpha = _extract_selected_hyperparameters(hp_selection)

    # Step 2: Independent STRATA clustering on final training H.
    distances_km, final_neighbors = build_neighborhoods(final_train, orbit_config.cluster)
    final_labels, _ = expand_clusters(final_neighbors, orbit_config.cluster.min_samples)
    final_weights = sample_weights(final_labels, orbit_config.weights)

    # Step 3: In-sample ORBIT log relative density priorities at H locations.
    final_lat = np.array([event.lat for event in final_train], dtype=np.float64)
    final_lon = np.array([event.lon for event in final_train], dtype=np.float64)
    final_xyz = unit_vectors(final_lat, final_lon)
    priorities = vmf_log_relative_density(
        final_xyz,
        final_xyz,
        final_weights,
        kappa=kappa,
        alpha=alpha,
    )

    # Step 4: Build integer-bitset coverage masks over H.
    if config.target_mode == "event":
        group_ids = np.arange(len(final_train), dtype=np.int64)
    else:
        group_ids = np.asarray(group_identifiers(final_labels), dtype=np.int64)

    masks, total_targets = build_coverage_masks(distances_km, group_ids, radius_km)
    if total_targets == 0:
        return {
            "status": "insufficient_data",
            "message": "Bilimsel değerlendirme için yeterli gözlem yok.",
        }

    # Step 5: Greedy maximum coverage vs in-sample density baseline.
    greedy_raw = greedy_maximum_coverage(masks, priorities, budget)
    baseline_raw = density_baseline(masks, priorities, budget)

    greedy_strategy = _format_strategy(final_train, greedy_raw, total_targets, test, radius_km)
    baseline_strategy = _format_strategy(final_train, baseline_raw, total_targets, test, radius_km)

    # Step 6: Theoretical lower bound & exact small-instance benchmark.
    approx_bound = _approximation_lower_bound(budget)
    exact_result = exact_small_instance(
        masks,
        budget,
        combination_limit=EXACT_COMBINATION_LIMIT,
    )
    if exact_result is not None:
        exact_optimum: int | None = int(exact_result["exact_optimum"])
        exact_ratio: float | None = (
            float(greedy_raw["covered_count"] / exact_optimum) if exact_optimum > 0 else 1.0
        )
    else:
        exact_optimum = None
        exact_ratio = None

    parameters: dict[str, Any] = {
        "budget": budget,
        "radius_km": radius_km,
        "target_mode": config.target_mode,
        "orbit_weights": orbit_config.weights,
        "orbit_replay": orbit_config.replay,
        "selected_kappa": kappa,
        "selected_alpha": alpha,
        "cluster_eps_km": float(orbit_config.cluster.eps_km),
        "cluster_eps_hours": float(orbit_config.cluster.eps_hours),
        "cluster_min_samples": int(orbit_config.cluster.min_samples),
        "cluster_min_mag": float(orbit_config.cluster.min_mag),
        "exact_combination_limit": EXACT_COMBINATION_LIMIT,
    }

    return {
        "budget": budget,
        "radius_km": radius_km,
        "target_mode": config.target_mode,
        "greedy": greedy_strategy,
        "baseline": baseline_strategy,
        "approximation_lower_bound": approx_bound,
        "exact_optimum": exact_optimum,
        "exact_ratio": exact_ratio,
        "provenance": _build_provenance(
            catalog.snapshot_id,
            final_train,
            test,
            greedy_strategy,
            baseline_strategy,
            parameters,
        ),
    }
