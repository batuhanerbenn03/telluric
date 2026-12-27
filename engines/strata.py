"""STRATA — Deterministic two-condition spherical DBSCAN variant.

Clusters timestamped seismic events using separate epicentral distance
(haversine, km) and temporal separation (ms) thresholds, with deterministic
FIFO queue expansion over events sorted ascending by (time_ms, id).

Pure Python + NumPy (float64) only.
"""

from __future__ import annotations

from collections import deque

import numpy as np

from core.geometry import medoid_index, pairwise_km
from core.models import ClusterConfig, Event, WeightMode

MS_PER_HOUR: float = 3_600_000.0


def build_neighborhoods(
    events: tuple[Event, ...],
    config: ClusterConfig,
) -> tuple[np.ndarray, np.ndarray]:
    """Build pairwise epicentral distance matrix and boolean neighborhood mask.

    Return:
        distances_km: float64[N, N]
        neighbors: bool[N, N]
    """
    n = len(events)
    if n == 0:
        return (
            np.empty((0, 0), dtype=np.float64),
            np.empty((0, 0), dtype=bool),
        )

    lat_deg = np.fromiter((e.lat for e in events), dtype=np.float64, count=n)
    lon_deg = np.fromiter((e.lon for e in events), dtype=np.float64, count=n)
    time_ms = np.fromiter((e.time_ms for e in events), dtype=np.int64, count=n)

    distances_km = pairwise_km(lat_deg, lon_deg)
    eps_km = float(config.eps_km)
    eps_ms = float(config.eps_hours) * MS_PER_HOUR

    time_diff_ms = np.abs(time_ms[:, None] - time_ms[None, :])
    neighbors = (distances_km <= eps_km) & (time_diff_ms <= eps_ms)
    return distances_km, neighbors


def expand_clusters(
    neighbors: np.ndarray,
    min_samples: int,
) -> tuple[np.ndarray, np.ndarray]:
    """Run deterministic FIFO cluster expansion from the neighborhood matrix.

    Return:
        labels: int32[N], noise = -1
        core_mask: bool[N]
    """
    if min_samples < 1:
        raise ValueError("min_samples must be at least 1.")

    adj = np.asarray(neighbors, dtype=bool)
    if adj.ndim != 2 or adj.shape[0] != adj.shape[1]:
        raise ValueError("neighbors must be a square 2D boolean array.")

    n = adj.shape[0]
    if n == 0:
        return np.empty((0,), dtype=np.int32), np.empty((0,), dtype=bool)

    counts = adj.sum(axis=1)
    core_mask = counts >= int(min_samples)
    labels = np.full(n, -1, dtype=np.int32)

    cluster_id = 0
    for i in range(n):
        if not core_mask[i] or labels[i] != -1:
            continue

        labels[i] = cluster_id
        queue: deque[int] = deque([i])
        while queue:
            current = queue.popleft()
            nbr_indices = np.flatnonzero(adj[current])
            for j_raw in nbr_indices:
                j = int(j_raw)
                if labels[j] == -1:
                    labels[j] = cluster_id
                    if core_mask[j]:
                        queue.append(j)
        cluster_id += 1

    return labels, core_mask


def group_identifiers(
    labels: np.ndarray,
) -> np.ndarray:
    """Return a dense integer group ID per event (0..G-1).

    Each noise event (label == -1) receives its own unique singleton group ID.
    """
    arr = np.asarray(labels, dtype=np.int32)
    if arr.ndim != 1:
        raise ValueError("labels must be a 1D integer array.")

    n = arr.shape[0]
    if n == 0:
        return np.empty((0,), dtype=np.int32)

    groups = np.empty(n, dtype=np.int32)

    cluster_labels = np.unique(arr[arr >= 0])
    next_group = 0
    for lbl in cluster_labels:
        groups[arr == lbl] = next_group
        next_group += 1

    noise_indices = np.flatnonzero(arr == -1)
    for idx in noise_indices:
        groups[idx] = next_group
        next_group += 1

    return groups


def sample_weights(
    labels: np.ndarray,
    mode: WeightMode,
) -> np.ndarray:
    """Compute normalized event weights under the chosen weighting policy.

    - "event": w_i = 1 / N
    - "group": w_i = 1 / (G * n_{g(i)}) where each noise event is a singleton
    """
    arr = np.asarray(labels, dtype=np.int32)
    if arr.ndim != 1:
        raise ValueError("labels must be a 1D integer array.")

    n = arr.shape[0]
    if n == 0:
        return np.empty((0,), dtype=np.float64)

    if mode == "event":
        return np.full(n, 1.0 / float(n), dtype=np.float64)

    if mode == "group":
        groups = group_identifiers(arr)
        unique_groups, inverse, counts = np.unique(
            groups, return_inverse=True, return_counts=True
        )
        num_groups = float(unique_groups.size)
        return (1.0 / (num_groups * counts[inverse].astype(np.float64))).astype(
            np.float64
        )

    raise ValueError(f"Unsupported weight mode: {mode!r}")


def summarize_clusters(
    events: tuple[Event, ...],
    labels: np.ndarray,
    core_mask: np.ndarray,
    distances_km: np.ndarray,
) -> list[dict]:
    """Build per-cluster summary dictionaries matching ClusterSummary schema."""
    lbl_arr = np.asarray(labels, dtype=np.int32)
    core_arr = np.asarray(core_mask, dtype=bool)
    dist_arr = np.asarray(distances_km, dtype=np.float64)

    unique_labels = np.unique(lbl_arr[lbl_arr >= 0])
    summaries: list[dict] = []

    for lbl in unique_labels:
        member_idx = np.flatnonzero(lbl_arr == lbl).astype(np.int64)
        rep_idx = medoid_index(dist_arr, member_idx)

        count = int(member_idx.size)
        core_count = int(np.sum(core_arr[member_idx]))
        border_count = count - core_count

        times = [events[int(i)].time_ms for i in member_idx]
        duration_hours = float(max(times) - min(times)) / MS_PER_HOUR
        max_mag = float(max(events[int(i)].mag for i in member_idx))
        event_ids = [events[int(i)].id for i in member_idx]

        summaries.append(
            {
                "cluster_id": f"C{int(lbl) + 1:04d}",
                "representative_event_id": events[rep_idx].id,
                "count": count,
                "core_count": core_count,
                "border_count": border_count,
                "duration_hours": duration_hours,
                "max_mag": max_mag,
                "event_ids": event_ids,
            }
        )

    return summaries


def run_strata(
    events: tuple[Event, ...],
    config: ClusterConfig,
) -> dict:
    """Execute deterministic STRATA clustering and return StrataResult dict."""
    sorted_events = tuple(sorted(events, key=lambda e: (e.time_ms, e.id)))
    n = len(sorted_events)

    distances_km, neighbors = build_neighborhoods(sorted_events, config)
    labels, core_mask = expand_clusters(neighbors, config.min_samples)
    groups = group_identifiers(labels)
    ev_weights = sample_weights(labels, "event")
    grp_weights = sample_weights(labels, "group")
    clusters = summarize_clusters(sorted_events, labels, core_mask, distances_km)

    label_to_cluster_id: dict[int, str] = {
        int(lbl): f"C{int(lbl) + 1:04d}" for lbl in np.unique(labels[labels >= 0])
    }

    members: list[dict] = []
    for i, ev in enumerate(sorted_events):
        lbl = int(labels[i])
        if lbl == -1:
            cluster_id: str | None = None
            role = "noise"
        elif core_mask[i]:
            cluster_id = label_to_cluster_id[lbl]
            role = "core"
        else:
            cluster_id = label_to_cluster_id[lbl]
            role = "border"

        members.append(
            {
                "event_id": ev.id,
                "cluster_id": cluster_id,
                "group_id": int(groups[i]),
                "role": role,
                "event_weight": float(ev_weights[i]),
                "group_weight": float(grp_weights[i]),
            }
        )

    core_count = int(np.sum(core_mask))
    noise_count = int(np.sum(labels == -1))
    border_count = n - core_count - noise_count
    group_count = int(np.unique(groups).size) if n > 0 else 0

    return {
        "event_count": n,
        "cluster_count": len(clusters),
        "core_count": core_count,
        "border_count": border_count,
        "noise_count": noise_count,
        "group_count": group_count,
        "members": members,
        "clusters": clusters,
        "provenance": {},
    }
