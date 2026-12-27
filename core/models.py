"""Shared immutable data models for TELLURIC."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

WeightMode = Literal["event", "group"]
ReplayMode = Literal["origin", "revision_filtered"]
RoleType = Literal["core", "border", "noise"]
EngineName = Literal["strata", "orbit", "aperture"]


@dataclass(frozen=True, slots=True)
class Event:
    id: str
    time_ms: int
    updated_ms: int
    lon: float
    lat: float
    depth_km: float
    mag: float
    mag_type: str | None
    place: str | None
    status: str | None
    network: str | None
    url: str | None
    source_id: str = "SRC-01"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class Catalog:
    snapshot_id: str
    generated_ms: int
    events: tuple[Event, ...]
    raw_count: int
    excluded_count: int

    def to_dict(self) -> dict[str, Any]:
        return {
            "generated_ms": self.generated_ms,
            "raw_count": self.raw_count,
            "excluded_count": self.excluded_count,
            "events": [e.to_dict() for e in self.events],
        }


@dataclass(frozen=True, slots=True)
class ClusterConfig:
    eps_km: float = 100.0
    eps_hours: float = 48.0
    min_samples: int = 4
    min_mag: float = 4.5

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class OrbitConfig:
    weights: WeightMode = "group"
    replay: ReplayMode = "origin"
    cluster: ClusterConfig = field(default_factory=ClusterConfig)

    def to_dict(self) -> dict[str, Any]:
        return {
            "weights": self.weights,
            "replay": self.replay,
            "cluster": self.cluster.to_dict(),
        }


@dataclass(frozen=True, slots=True)
class ApertureConfig:
    budget: int = 8
    radius_km: float = 250.0
    target_mode: WeightMode = "group"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class ProvenanceRef:
    data_sources: list[str]
    method_sources: list[str]
    method_id: str | None
    event_ids: list[str]
    snapshot_id: str
    experiment_id: str | None
    parameters: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class ClusterMember:
    event_id: str
    cluster_id: str | None
    group_id: int
    role: RoleType
    event_weight: float
    group_weight: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class ClusterSummary:
    cluster_id: str
    representative_event_id: str
    count: int
    core_count: int
    border_count: int
    duration_hours: float
    max_mag: float
    event_ids: list[str]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class StrataResult:
    event_count: int
    cluster_count: int
    core_count: int
    border_count: int
    noise_count: int
    group_count: int
    members: list[ClusterMember]
    clusters: list[ClusterSummary]
    provenance: dict[str, ProvenanceRef]

    def to_dict(self) -> dict[str, Any]:
        return {
            "event_count": self.event_count,
            "cluster_count": self.cluster_count,
            "core_count": self.core_count,
            "border_count": self.border_count,
            "noise_count": self.noise_count,
            "group_count": self.group_count,
            "members": [m.to_dict() for m in self.members],
            "clusters": [c.to_dict() for c in self.clusters],
            "provenance": {k: v.to_dict() for k, v in self.provenance.items()},
        }


@dataclass(frozen=True, slots=True)
class CandidateScore:
    kappa: float
    alpha: float
    validation_ig: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class DensityGrid:
    width: int
    height: int
    lon0: float
    lat0: float
    dx: float
    dy: float
    unit: Literal["log_relative_density"]
    values: list[float]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class OrbitContribution:
    event_id: str
    log_relative_density: float

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class OrbitResult:
    weights: WeightMode
    replay: ReplayMode
    train_count: int
    validation_count: int
    final_train_count: int
    test_count: int
    revised_train_count: int
    revised_final_train_count: int
    selected: CandidateScore
    candidates: list[CandidateScore]
    test_ig: float
    uniform_ig: float
    contributions: list[OrbitContribution]
    grid: DensityGrid | None
    provenance: dict[str, ProvenanceRef]

    def to_dict(self) -> dict[str, Any]:
        return {
            "weights": self.weights,
            "replay": self.replay,
            "train_count": self.train_count,
            "validation_count": self.validation_count,
            "final_train_count": self.final_train_count,
            "test_count": self.test_count,
            "revised_train_count": self.revised_train_count,
            "revised_final_train_count": self.revised_final_train_count,
            "selected": self.selected.to_dict(),
            "candidates": [c.to_dict() for c in self.candidates],
            "test_ig": self.test_ig,
            "uniform_ig": self.uniform_ig,
            "contributions": [c.to_dict() for c in self.contributions],
            "grid": self.grid.to_dict() if self.grid is not None else None,
            "provenance": {k: v.to_dict() for k, v in self.provenance.items()},
        }


@dataclass(frozen=True, slots=True)
class WindowSelection:
    order: int
    event_id: str
    lat: float
    lon: float
    marginal_gain: int
    cumulative_gain: int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True, slots=True)
class CoverageStrategy:
    selected: list[WindowSelection]
    training_covered: int
    training_total: int
    training_fraction: float
    test_covered: int
    test_total: int
    test_fraction: float
    covered_test_ids: list[str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "selected": [s.to_dict() for s in self.selected],
            "training_covered": self.training_covered,
            "training_total": self.training_total,
            "training_fraction": self.training_fraction,
            "test_covered": self.test_covered,
            "test_total": self.test_total,
            "test_fraction": self.test_fraction,
            "covered_test_ids": list(self.covered_test_ids),
        }


@dataclass(frozen=True, slots=True)
class ApertureResult:
    budget: int
    radius_km: float
    target_mode: WeightMode
    greedy: CoverageStrategy
    baseline: CoverageStrategy
    approximation_lower_bound: float
    exact_optimum: int | None
    exact_ratio: float | None
    provenance: dict[str, ProvenanceRef]

    def to_dict(self) -> dict[str, Any]:
        return {
            "budget": self.budget,
            "radius_km": self.radius_km,
            "target_mode": self.target_mode,
            "greedy": self.greedy.to_dict(),
            "baseline": self.baseline.to_dict(),
            "approximation_lower_bound": self.approximation_lower_bound,
            "exact_optimum": self.exact_optimum,
            "exact_ratio": self.exact_ratio,
            "provenance": {k: v.to_dict() for k, v in self.provenance.items()},
        }


@dataclass(frozen=True, slots=True)
class ExperimentRecord:
    schema_version: Literal["1.0"]
    experiment_id: str
    snapshot_id: str
    engine: EngineName
    engine_version: Literal["1.0.0"]
    created_utc: str
    source_hashes: dict[str, str]
    parameters: dict[str, Any]
    input_event_ids: list[str]
    parent_experiment_ids: list[str]
    result: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
