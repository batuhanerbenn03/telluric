"""Spherical geometry utilities for TELLURIC.

All distances are approximate spherical surface (epicentral) distances using
the haversine formula with mean Earth radius R = 6371.0 km. Focus depth is
excluded from all distance calculations.

Pure Python + NumPy (float64) only.
"""

from __future__ import annotations

import numpy as np
from numpy.typing import NDArray

FloatArray = NDArray[np.float64]

EARTH_RADIUS_KM: float = 6371.0


def haversine_km(
    lat1: FloatArray,
    lon1: FloatArray,
    lat2: FloatArray,
    lon2: FloatArray,
) -> FloatArray:
    """Compute great-circle epicentral distance in kilometers via haversine.

    Inputs are latitudes and longitudes in degrees. Broadcasting follows
    standard NumPy rules. Output is float64 in kilometers.
    """
    phi1 = np.deg2rad(np.asarray(lat1, dtype=np.float64))
    lam1 = np.deg2rad(np.asarray(lon1, dtype=np.float64))
    phi2 = np.deg2rad(np.asarray(lat2, dtype=np.float64))
    lam2 = np.deg2rad(np.asarray(lon2, dtype=np.float64))

    dphi = phi2 - phi1
    dlam = lam2 - lam1

    sin_half_dphi = np.sin(dphi * 0.5)
    sin_half_dlam = np.sin(dlam * 0.5)
    a = sin_half_dphi * sin_half_dphi + np.cos(phi1) * np.cos(phi2) * (
        sin_half_dlam * sin_half_dlam
    )
    a = np.clip(a, 0.0, 1.0)
    dist = 2.0 * EARTH_RADIUS_KM * np.arcsin(np.sqrt(a))
    return np.asarray(dist, dtype=np.float64)


def pairwise_km(
    lat_deg: FloatArray,
    lon_deg: FloatArray,
) -> FloatArray:
    """Compute the N x N symmetric pairwise haversine distance matrix (km)."""
    lat = np.asarray(lat_deg, dtype=np.float64)
    lon = np.asarray(lon_deg, dtype=np.float64)
    if lat.ndim != 1 or lon.ndim != 1 or lat.shape[0] != lon.shape[0]:
        raise ValueError("lat_deg and lon_deg must be 1D arrays of equal length.")

    n = lat.shape[0]
    if n == 0:
        return np.empty((0, 0), dtype=np.float64)

    dist = haversine_km(lat[:, None], lon[:, None], lat[None, :], lon[None, :])
    np.fill_diagonal(dist, 0.0)
    return dist


def cross_distance_km(
    a_lat: FloatArray,
    a_lon: FloatArray,
    b_lat: FloatArray,
    b_lon: FloatArray,
) -> FloatArray:
    """Compute the M x N haversine distance matrix between two coordinate sets."""
    al = np.asarray(a_lat, dtype=np.float64)
    ao = np.asarray(a_lon, dtype=np.float64)
    bl = np.asarray(b_lat, dtype=np.float64)
    bo = np.asarray(b_lon, dtype=np.float64)

    if al.ndim != 1 or ao.ndim != 1 or al.shape[0] != ao.shape[0]:
        raise ValueError("a_lat and a_lon must be 1D arrays of equal length.")
    if bl.ndim != 1 or bo.ndim != 1 or bl.shape[0] != bo.shape[0]:
        raise ValueError("b_lat and b_lon must be 1D arrays of equal length.")

    if al.shape[0] == 0 or bl.shape[0] == 0:
        return np.empty((al.shape[0], bl.shape[0]), dtype=np.float64)

    return haversine_km(al[:, None], ao[:, None], bl[None, :], bo[None, :])


def unit_vectors(
    lat_deg: FloatArray,
    lon_deg: FloatArray,
) -> FloatArray:
    """Convert geographic coordinates (degrees) to 3D unit vectors on S^2."""
    phi = np.deg2rad(np.asarray(lat_deg, dtype=np.float64))
    lam = np.deg2rad(np.asarray(lon_deg, dtype=np.float64))

    cos_phi = np.cos(phi)
    x = cos_phi * np.cos(lam)
    y = cos_phi * np.sin(lam)
    z = np.sin(phi)
    return np.asarray(np.stack((x, y, z), axis=-1), dtype=np.float64)


def medoid_index(
    distance_matrix: FloatArray,
    member_indices: NDArray[np.int64],
) -> int:
    """Return the global index of the medoid event among member_indices.

    Minimizes the total within-cluster distance sum_j d(i, j).
    Ties resolve deterministically to the first index in member_indices.
    """
    idx = np.asarray(member_indices, dtype=np.int64)
    if idx.ndim != 1 or idx.size == 0:
        raise ValueError("member_indices must be a non-empty 1D array.")

    mat = np.asarray(distance_matrix, dtype=np.float64)
    sub = mat[np.ix_(idx, idx)]
    totals = sub.sum(axis=1)
    best_pos = int(np.argmin(totals))
    return int(idx[best_pos])
