"""HTTP API integration tests on an ephemeral loopback server (`127.0.0.1:0`).

Runs against an isolated ``tmp_path`` copy of ``config/``, ``web/``, and
verified ``data/`` so the real production ``data/experiments/`` directory is
never mutated by QA runs.
"""

from __future__ import annotations

import http.client
import json
import shutil
import threading
from pathlib import Path
from typing import Any, Iterator

import pytest

from server import create_server


@pytest.fixture(scope="module")
def api_server(tmp_path_factory: pytest.TempPathFactory) -> Iterator[tuple[str, int]]:
    src_root = Path(__file__).resolve().parent.parent
    work_root = tmp_path_factory.mktemp("telluric_api_root")

    shutil.copytree(src_root / "config", work_root / "config")
    shutil.copytree(src_root / "web", work_root / "web")
    if (src_root / "schemas").is_dir():
        shutil.copytree(src_root / "schemas", work_root / "schemas")

    data_dst = work_root / "data"
    data_dst.mkdir()
    shutil.copy2(src_root / "data" / "provenance_manifest.json", data_dst / "provenance_manifest.json")
    if (src_root / "data" / "verified").is_dir():
        shutil.copytree(src_root / "data" / "verified", data_dst / "verified")
    if (src_root / "data" / "evidence").is_dir():
        shutil.copytree(src_root / "data" / "evidence", data_dst / "evidence")
    (data_dst / "experiments").mkdir(exist_ok=True)

    srv = create_server(host="127.0.0.1", port=0, root=work_root)
    host, port = srv.server_address[0], int(srv.server_address[1])
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    try:
        yield host, port
    finally:
        srv.shutdown()
        srv.server_close()
        thread.join(timeout=5)


def _request(
    host: str,
    port: int,
    method: str,
    path: str,
    *,
    body: bytes | None = None,
    headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, str], bytes]:
    conn = http.client.HTTPConnection(host, port, timeout=30)
    try:
        conn.request(method, path, body=body, headers=headers or {})
        resp = conn.getresponse()
        data = resp.read()
        resp_headers = {k.lower(): v for k, v in resp.getheaders()}
        return resp.status, resp_headers, data
    finally:
        conn.close()


def _get_json(host: str, port: int, path: str) -> tuple[int, dict[str, Any]]:
    status, headers, raw = _request(host, port, "GET", path)
    assert "application/json" in headers.get("content-type", "")
    assert headers.get("x-content-type-options") == "nosniff"
    assert headers.get("x-frame-options") == "DENY"
    return status, json.loads(raw.decode("utf-8"))


def _post_json(host: str, port: int, path: str, payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    raw_body = json.dumps(payload).encode("utf-8")
    status, headers, raw = _request(
        host,
        port,
        "POST",
        path,
        body=raw_body,
        headers={"Content-Type": "application/json"},
    )
    assert "application/json" in headers.get("content-type", "")
    return status, json.loads(raw.decode("utf-8"))


def test_get_static_index_and_traversal_blocked(api_server: tuple[str, int]) -> None:
    host, port = api_server
    status, headers, body = _request(host, port, "GET", "/")
    assert status == 200
    assert "text/html" in headers.get("content-type", "")
    assert b"TELLURIC" in body

    status_trav, _, _ = _request(host, port, "GET", "/../config/sources.json")
    assert status_trav == 404

    status_bs, _, _ = _request(host, port, "GET", "/css%5Ctokens.css")
    assert status_bs == 404


def test_get_core_routes(api_server: tuple[str, int]) -> None:
    host, port = api_server

    for path in (
        "/api/health",
        "/api/config",
        "/api/catalog",
        "/api/catalog/latest",
        "/api/catalog/focus",
        "/api/map/world",
        "/api/summary",
        "/api/sources",
        "/api/sources/SRC-01",
        "/api/sources/SRC-15",
        "/api/methods",
        "/api/snapshots",
        "/api/experiments",
    ):
        status, data = _get_json(host, port, path)
        assert status == 200, f"GET {path} returned {status}: {data}"
        assert data.get("ok") is True

    _, src15 = _get_json(host, port, "/api/sources/SRC-15")
    assert src15["data"]["status"] == "verified"
    assert src15["data"]["http_status"] == 200


def test_strata_orbit_aperture_and_experiment_export_csv(api_server: tuple[str, int]) -> None:
    host, port = api_server

    # STRATA
    st, strata_resp = _post_json(
        host,
        port,
        "/api/strata/run",
        {"eps_km": 100, "eps_hours": 48, "min_samples": 4, "min_mag": 4.5},
    )
    assert st == 200, strata_resp
    assert strata_resp["ok"] is True
    exp_id = strata_resp["meta"]["experiment_id"]
    assert isinstance(exp_id, str) and len(exp_id) == 64

    # ORBIT (without grid for fast API contract check)
    st, orbit_resp = _post_json(
        host,
        port,
        "/api/orbit/run",
        {"weights": "group", "replay": "origin", "include_grid": False},
    )
    assert st == 200, orbit_resp
    assert len(orbit_resp["data"]["candidates"]) == 22

    # APERTURE
    st, ap_resp = _post_json(
        host,
        port,
        "/api/aperture/run",
        {"budget": 8, "radius_km": 250, "weights": "group", "target_mode": "group", "replay": "origin"},
    )
    assert st == 200, ap_resp
    assert ap_resp["data"]["greedy"]["training_covered"] >= ap_resp["data"]["baseline"]["training_covered"]

    # Persistence: list, detail, export JSON, events CSV
    st, listed = _get_json(host, port, "/api/experiments")
    assert st == 200
    assert any(item["experiment_id"] == exp_id for item in listed["data"]["experiments"])

    st, detail = _get_json(host, port, f"/api/experiments/{exp_id}")
    assert st == 200
    assert detail["data"]["experiment_id"] == exp_id

    st, exp_headers, exp_body = _request(host, port, "GET", f"/api/experiments/{exp_id}/export")
    assert st == 200
    assert "attachment" in exp_headers.get("content-disposition", "").lower()
    exported = json.loads(exp_body.decode("utf-8"))
    assert exported["experiment_id"] == exp_id

    st, csv_headers, csv_body = _request(host, port, "GET", f"/api/experiments/{exp_id}/events.csv")
    assert st == 200
    assert "text/csv" in csv_headers.get("content-type", "")
    assert "attachment" in csv_headers.get("content-disposition", "").lower()
    lines = csv_body.decode("utf-8").strip().splitlines()
    assert len(lines) >= 2


def test_strict_error_codes(api_server: tuple[str, int]) -> None:
    host, port = api_server

    # 400 INVALID_JSON
    st, _, raw = _request(
        host,
        port,
        "POST",
        "/api/strata/run",
        body=b"{not-valid-json",
        headers={"Content-Type": "application/json"},
    )
    assert st == 400
    assert json.loads(raw.decode("utf-8"))["error"]["code"] == "INVALID_JSON"

    # 403 Forbidden (bad Host header)
    st, _, _ = _request(host, port, "GET", "/api/health", headers={"Host": "evil.local:9999"})
    assert st == 403

    # 403 Forbidden (bad Origin header on POST)
    st, _, _ = _request(
        host,
        port,
        "POST",
        "/api/strata/run",
        body=b"{}",
        headers={"Content-Type": "application/json", "Origin": "https://other.invalid"},
    )
    assert st == 403

    # 404 Not Found
    st, _, _ = _request(host, port, "GET", "/api/does-not-exist")
    assert st == 404

    st, _, _ = _request(host, port, "GET", "/api/sources/SRC-99")
    assert st == 404

    # 415 Unsupported Media Type
    st, _, _ = _request(
        host,
        port,
        "POST",
        "/api/strata/run",
        body=b"{}",
        headers={"Content-Type": "text/plain"},
    )
    assert st == 415

    # 422 Invalid Parameter (out of bounds & unknown key)
    st, err_oob = _post_json(host, port, "/api/strata/run", {"eps_km": 9999})
    assert st == 422
    assert err_oob["error"]["code"] == "INVALID_PARAMETER"

    st, err_unk = _post_json(host, port, "/api/aperture/run", {"unknown_field": 1})
    assert st == 422
    assert err_unk["error"]["code"] == "INVALID_PARAMETER"


def test_server_rejects_non_loopback_bind(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="loopback"):
        create_server(host="0.0.0.0", port=0, root=tmp_path)


def test_verify_endpoint_checksum_reporting(api_server: tuple[str, int]) -> None:
    """Verify POST /api/verify accurately compares SHA-256 hex digest strings."""
    host, port = api_server
    st, resp = _post_json(host, port, "/api/verify", {})
    assert st == 200, resp
    assert resp["ok"] is True
    assert resp["data"]["ok"] is True, f"/api/verify falsely reported failure: {resp['data']}"
    assert all(entry["ok"] is True for entry in resp["data"]["checked"])
