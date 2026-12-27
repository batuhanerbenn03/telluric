"""Mathematical invariants for core/geometry.py per §7.2."""

from __future__ import annotations

import math

import numpy as np
import pytest

from core.geometry import (
    EARTH_RADIUS_KM,
    cross_distance_km,
    haversine_km,
    medoid_index,
    pairwise_km,
    unit_vectors,
)


def test_identical_coordinates_zero() -> None:
    d = haversine_km(np.array([38.4237, 0.0, -45.0]), np.array([27.1428, 180.0, -120.0]),
                     np.array([38.4237, 0.0, -45.0]), np.array([27.1428, 180.0, -120.0]))
    assert np.all(np.isfinite(d))
    assert np.all(d <= 1e-9)


def test_symmetry() -> None:
    lat1 = np.array([38.4237, 35.6762, -33.4489, 10.0])
    lon1 = np.array([27.1428, 139.6503, -70.6693, 179.9])
    lat2 = np.array([41.0082, -15.0, 51.5074, 10.0])
    lon2 = np.array([28.9784, -175.0, -0.1278, -179.9])
    d12 = haversine_km(lat1, lon1, lat2, lon2)
    d21 = haversine_km(lat2, lon2, lat1, lon1)
    assert np.all(np.abs(d12 - d21) <= 1e-9)


def test_antipodal_distance() -> None:
    expected = math.pi * EARTH_RADIUS_KM  # 20015.086796020572 km
    d = float(haversine_km(0.0, 0.0, 0.0, 180.0))
    assert abs(d - expected) <= 1e-5
    assert abs(d - 20015.086796) <= 1e-5


def test_equator_one_degree_longitude() -> None:
    expected = (math.pi / 180.0) * EARTH_RADIUS_KM  # 111.19492664455873 km
    d = float(haversine_km(0.0, 10.0, 0.0, 11.0))
    assert abs(d - 111.194927) <= 1e-5
    assert abs(d - expected) <= 1e-5


def test_dateline_crossing_short_distance() -> None:
    expected = 0.2 * (math.pi / 180.0) * EARTH_RADIUS_KM  # 22.238985 km
    d = float(haversine_km(0.0, 179.9, 0.0, -179.9))
    assert abs(d - 22.238985) <= 1e-5
    assert abs(d - expected) <= 1e-5


def test_unit_vector_norms() -> None:
    lats = np.array([-90.0, -45.0, 0.0, 38.4237, 90.0, 0.0, 0.0])
    lons = np.array([0.0, -179.9, 180.0, 27.1428, 42.0, -180.0, 90.0])
    vecs = unit_vectors(lats, lons)
    assert vecs.shape == (len(lats), 3)
    assert vecs.dtype == np.float64
    norms = np.linalg.norm(vecs, axis=1)
    assert np.all(np.abs(norms - 1.0) <= 1e-12)


def test_pairwise_diagonal_and_symmetry() -> None:
    lats = np.array([38.4, 39.1, -10.5, 0.0, 0.0])
    lons = np.array([27.1, 28.2, 120.3, 179.9, -179.9])
    mat = pairwise_km(lats, lons)
    assert mat.shape == (5, 5)
    assert np.all(np.isfinite(mat))
    assert np.all(np.abs(np.diag(mat)) <= 1e-12)
    assert np.all(np.abs(mat - mat.T) <= 1e-9)
    assert abs(mat[3, 4] - 22.238985) <= 1e-5


def test_pairwise_empty_and_validation() -> None:
    empty = pairwise_km(np.array([]), np.array([]))
    assert empty.shape == (0, 0)
    with pytest.raises(ValueError):
        pairwise_km(np.array([1.0, 2.0]), np.array([1.0]))


def test_cross_distance_km_shape_and_empty() -> None:
    d = cross_distance_km(np.array([0.0, 0.0]), np.array([0.0, 1.0]), np.array([0.0]), np.array([0.0]))
    assert d.shape == (2, 1)
    assert d[0, 0] <= 1e-9
    assert abs(d[1, 0] - 111.194927) <= 1e-5

    empty = cross_distance_km(np.array([]), np.array([]), np.array([0.0]), np.array([0.0]))
    assert empty.shape == (0, 1)


def test_medoid_index_and_tie_breaking() -> None:
    # Three points on equator at lon 0, 1, 2 -> medoid is index 1
    lats = np.array([0.0, 0.0, 0.0])
    lons = np.array([0.0, 1.0, 2.0])
    mat = pairwise_km(lats, lons)
    assert medoid_index(mat, np.array([0, 1, 2])) == 1

    # Tie between index 0 and index 1 -> resolves to first index in member_indices
    tie_mat = np.array([[0.0, 10.0], [10.0, 0.0]], dtype=np.float64)
    assert medoid_index(tie_mat, np.array([0, 1])) == 0
    assert medoid_index(tie_mat, np.array([1, 0])) == 1
