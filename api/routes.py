"""HTTP route dispatcher for TELLURIC API (§5.9)."""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import parse_qs

from api import handlers
from api.handlers import AppContext
from core.errors import NotFoundError

_SOURCE_DETAIL_RE = re.compile(r"^/api/sources/([A-Za-z0-9_-]+)$")
_EXP_DETAIL_RE = re.compile(r"^/api/experiments/([A-Za-z0-9_-]+)$")
_EXP_EXPORT_RE = re.compile(r"^/api/experiments/([A-Za-z0-9_-]+)/export$")
_EXP_CSV_RE = re.compile(r"^/api/experiments/([A-Za-z0-9_-]+)/events\.csv$")


def dispatch_get(
    ctx: AppContext, path: str, query_string: str
) -> tuple[str, int, Any, dict[str, str]]:
    """
    Dispatch a GET API request.
    Returns: (kind, status, payload, extra_headers)
      kind in {"json", "json_download", "csv_download"}
    """
    query = parse_qs(query_string, keep_blank_values=False)

    static_routes = {
        "/api/health": handlers.handle_health,
        "/api/config": handlers.handle_config,
        "/api/catalog": handlers.handle_catalog,
        "/api/catalog/latest": handlers.handle_catalog_latest,
        "/api/catalog/focus": handlers.handle_catalog_focus,
        "/api/map/world": handlers.handle_map_world,
        "/api/summary": handlers.handle_summary,
        "/api/sources": handlers.handle_sources,
        "/api/methods": handlers.handle_methods,
        "/api/snapshots": handlers.handle_snapshots,
        "/api/experiments": handlers.handle_experiments_list,
    }

    handler = static_routes.get(path)
    if handler is not None:
        status, payload = handler(ctx, query)
        return "json", status, payload, {}

    m = _SOURCE_DETAIL_RE.match(path)
    if m:
        status, payload = handlers.handle_source_detail(ctx, m.group(1))
        return "json", status, payload, {}

    m = _EXP_EXPORT_RE.match(path)
    if m:
        status, payload, filename = handlers.handle_experiment_export(ctx, m.group(1))
        headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
        return "json_download", status, payload, headers

    m = _EXP_CSV_RE.match(path)
    if m:
        status, csv_text, filename = handlers.handle_experiment_events_csv(ctx, m.group(1))
        headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
        return "csv_download", status, csv_text, headers

    m = _EXP_DETAIL_RE.match(path)
    if m:
        status, payload = handlers.handle_experiment_detail(ctx, m.group(1))
        return "json", status, payload, {}

    raise NotFoundError("API uç noktası bulunamadı.", details={"path": path})


def dispatch_post(
    ctx: AppContext, path: str, body: dict[str, Any]
) -> tuple[int, dict[str, Any]]:
    """Dispatch a POST API request."""
    post_routes = {
        "/api/refresh": handlers.handle_refresh,
        "/api/verify": handlers.handle_verify,
        "/api/strata/run": handlers.handle_strata_run,
        "/api/orbit/run": handlers.handle_orbit_run,
        "/api/aperture/run": handlers.handle_aperture_run,
        "/api/pipeline/run": handlers.handle_pipeline_run,
    }
    handler = post_routes.get(path)
    if handler is None:
        raise NotFoundError("API uç noktası bulunamadı.", details={"path": path})
    return handler(ctx, body)
