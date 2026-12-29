"""Build static GitHub Pages bundle in docs/ and generate branded QR codes."""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import qrcode
from PIL import Image, ImageDraw, ImageFont

from api.handlers import AppContext
from api.routes import dispatch_get, dispatch_post

LIVE_URL = "https://batuhanerbenn03.github.io/telluric/"
REPO_URL = "https://github.com/batuhanerbenn03/telluric"

DOCS_DIR = ROOT / "docs"
STATIC_API_DIR = DOCS_DIR / "static-api"
LINKEDIN_DIR = ROOT / "linkedin-paylasim-paketi"


def _write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def build_static_api(ctx: AppContext) -> None:
    STATIC_API_DIR.mkdir(parents=True, exist_ok=True)

    get_map = {
        "/api/health": ("health.json", ""),
        "/api/config": ("config.json", ""),
        "/api/catalog": ("catalog.json", ""),
        "/api/catalog/latest": ("catalog_latest.json", ""),
        "/api/catalog/focus": ("catalog_focus_35.json", "plate=35"),
        "/api/map/world": ("map_world.json", ""),
        "/api/summary": ("summary.json", ""),
        "/api/sources": ("sources.json", ""),
        "/api/methods": ("methods.json", ""),
        "/api/snapshots": ("snapshots.json", ""),
        "/api/experiments": ("experiments.json", ""),
    }

    for route, (filename, qs) in get_map.items():
        kind, status, payload, _ = dispatch_get(ctx, route, qs)
        if status != 200 or kind != "json":
            raise RuntimeError(f"GET {route} failed with status={status}, kind={kind}")
        _write_json(STATIC_API_DIR / filename, payload)
        print(f"  GET {route} -> static-api/{filename} (HTTP {status})")

    # Engine presets for real interactive controls on GitHub Pages
    strata_presets = {
        "strata_narrow.json": {"eps_km": 50.0, "eps_hours": 24.0, "min_samples": 4, "min_mag": 4.5},
        "strata_balanced.json": {"eps_km": 100.0, "eps_hours": 48.0, "min_samples": 4, "min_mag": 4.5},
        "strata_default.json": {"eps_km": 100.0, "eps_hours": 48.0, "min_samples": 4, "min_mag": 4.5},
        "strata_wide.json": {"eps_km": 200.0, "eps_hours": 96.0, "min_samples": 4, "min_mag": 4.5},
    }
    for filename, body in strata_presets.items():
        status, payload = dispatch_post(ctx, "/api/strata/run", body)
        if status != 200:
            raise RuntimeError(f"POST /api/strata/run {body} failed with status={status}")
        _write_json(STATIC_API_DIR / filename, payload)
        print(f"  POST /api/strata/run -> static-api/{filename} (HTTP {status})")

    for w in ("event", "group"):
        for r in ("origin", "revision_filtered"):
            fname = f"orbit_{w}_{r}.json"
            status, payload = dispatch_post(ctx, "/api/orbit/run", {"weights": w, "replay": r})
            if status != 200:
                raise RuntimeError(f"POST /api/orbit/run {w}/{r} failed with status={status}")
            _write_json(STATIC_API_DIR / fname, payload)
            print(f"  POST /api/orbit/run -> static-api/{fname} (HTTP {status})")

    # Keep backwards-compatible aliases
    for alias, src in [
        ("orbit_origin.json", "orbit_group_origin.json"),
        ("orbit_revision_filtered.json", "orbit_group_revision_filtered.json"),
    ]:
        shutil.copy2(STATIC_API_DIR / src, STATIC_API_DIR / alias)

    # Full APERTURE matrix for real budget / radius / target clicks
    for target in ("event", "group"):
        for budget in (4, 8, 12):
            for radius in (150, 250, 400):
                fname = f"aperture_{target}_k{budget}_r{radius}.json"
                body = {"budget": budget, "radius_km": float(radius), "target_mode": target}
                status, payload = dispatch_post(ctx, "/api/aperture/run", body)
                if status != 200:
                    raise RuntimeError(f"POST /api/aperture/run {body} failed with status={status}")
                _write_json(STATIC_API_DIR / fname, payload)
    shutil.copy2(STATIC_API_DIR / "aperture_group_k8_r250.json", STATIC_API_DIR / "aperture_default.json")
    print("  POST /api/aperture/run -> 18 interactive presets exported")

    status, payload = dispatch_post(ctx, "/api/pipeline/run", {})
    if status != 200:
        raise RuntimeError(f"POST /api/pipeline/run failed with status={status}")
    _write_json(STATIC_API_DIR / "pipeline_run.json", payload)
    print(f"  POST /api/pipeline/run -> static-api/pipeline_run.json (HTTP {status})")


def patch_docs_frontend() -> None:
    # Replace docs/js/api.js with static-first adapter (web/js/api.js stays untouched)
    api_static = """export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = {} } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function fetchStatic(relPath, options = {}) {
  const { signal } = options;
  let res;
  try {
    res = await fetch(relPath, { headers: { Accept: "application/json" }, signal });
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    throw new ApiError("Statik veri dosyasına ulaşılamadı.", { code: "NETWORK_ERROR" });
  }
  if (!res.ok) {
    throw new ApiError(`Veri okunamadı (HTTP ${res.status}).`, { status: res.status, code: `HTTP_${res.status}` });
  }
  return res.json();
}

export async function getJSON(path, options = {}) {
  return fetchStatic(path, options);
}

function nearestVal(val, list) {
  let best = list[0];
  let bestDiff = Math.abs(val - best);
  for (const item of list) {
    const d = Math.abs(val - item);
    if (d < bestDiff) { bestDiff = d; best = item; }
  }
  return best;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

async function runClientStrata(body, options) {
  const epsKm = Number(body?.eps_km ?? 100);
  const epsHours = Number(body?.eps_hours ?? 48);
  const minSamples = Number(body?.min_samples ?? 4);
  const minMag = Number(body?.min_mag ?? 4.5);

  if (Math.abs(minMag - 4.5) < 0.01) {
    if (epsKm === 50 && epsHours === 24 && minSamples === 4) return fetchStatic("./static-api/strata_narrow.json", options);
    if (epsKm === 100 && epsHours === 48 && minSamples === 4) return fetchStatic("./static-api/strata_balanced.json", options);
    if (epsKm === 200 && epsHours === 96 && minSamples === 4) return fetchStatic("./static-api/strata_wide.json", options);
  }

  // Real client-side spherical DBSCAN for any custom slider setting
  const baseRes = await fetchStatic("./static-api/catalog.json", options);
  const rawEvents = (baseRes?.data?.events || []).filter((e) => (e.mag ?? -99) >= minMag);
  const events = [...rawEvents].sort((a, b) => (a.time_ms - b.time_ms) || String(a.id).localeCompare(String(b.id)));
  const n = events.length;
  const epsMs = epsHours * 3600 * 1000;

  const neighbors = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    neighbors[i].push(i);
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(events[j].time_ms - events[i].time_ms) > epsMs) break;
      if (haversineKm(events[i].lat, events[i].lon, events[j].lat, events[j].lon) <= epsKm) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
    }
  }

  const labels = new Int32Array(n).fill(-1); // -1 noise
  const isCore = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (neighbors[i].length >= minSamples) isCore[i] = 1;
  }

  let cid = 0;
  for (let i = 0; i < n; i++) {
    if (!isCore[i] || labels[i] !== -1) continue;
    cid += 1;
    const queue = [i];
    labels[i] = cid;
    for (let q = 0; q < queue.length; q++) {
      const cur = queue[q];
      if (!isCore[cur]) continue;
      for (const nb of neighbors[cur]) {
        if (labels[nb] === -1) {
          labels[nb] = cid;
          if (isCore[nb]) queue.push(nb);
        }
      }
    }
  }

  let coreCount = 0, borderCount = 0, noiseCount = 0;
  const groups = new Map();
  const members = events.map((ev, i) => {
    const c = labels[i];
    let role = "noise";
    if (c !== -1) {
      role = isCore[i] ? "core" : "border";
      if (role === "core") coreCount++; else borderCount++;
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(ev);
    } else {
      noiseCount++;
    }
    return {
      event_id: ev.id,
      cluster_id: c === -1 ? null : `C${String(c).padStart(4, "0")}`,
      role,
      weight: c === -1 ? 1.0 : 1.0 / (groups.get(c)?.length || 1)
    };
  });

  const clusters = Array.from(groups.entries()).map(([k, evs]) => {
    const id = `C${String(k).padStart(4, "0")}`;
    let maxMag = -Infinity, minT = Infinity, maxT = -Infinity;
    let latSum = 0, lonSum = 0;
    for (const ev of evs) {
      if ((ev.mag ?? -99) > maxMag) maxMag = ev.mag;
      if (ev.time_ms < minT) minT = ev.time_ms;
      if (ev.time_ms > maxT) maxT = ev.time_ms;
      latSum += ev.lat;
      lonSum += ev.lon;
    }
    const rep = evs.reduce((best, ev) => ((ev.mag ?? -99) > (best.mag ?? -99) ? ev : best), evs[0]);
    return {
      cluster_id: id,
      count: evs.length,
      core_count: evs.filter((ev) => members[events.indexOf(ev)]?.role === "core").length,
      border_count: evs.filter((ev) => members[events.indexOf(ev)]?.role === "border").length,
      max_mag: maxMag,
      duration_hours: Math.max(0, (maxT - minT) / 3600000),
      centroid_lat: latSum / evs.length,
      centroid_lon: lonSum / evs.length,
      representative_event_id: rep.id
    };
  });

  return {
    ok: true,
    experiment_id: `client-${Math.round(epsKm)}-${Math.round(epsHours)}-${minSamples}`,
    data: {
      event_count: n,
      cluster_count: clusters.length,
      group_count: clusters.length + noiseCount,
      core_count: coreCount,
      border_count: borderCount,
      noise_count: noiseCount,
      clusters,
      members
    }
  };
}

export async function postJSON(path, body, options = {}) {
  if (path === "/api/strata/run") return runClientStrata(body || {}, options);
  if (path === "/api/orbit/run") {
    const w = body && body.weights === "event" ? "event" : "group";
    const r = body && body.replay === "revision_filtered" ? "revision_filtered" : "origin";
    return fetchStatic(`./static-api/orbit_${w}_${r}.json`, options);
  }
  if (path === "/api/aperture/run") {
    const target = body && body.target_mode === "event" ? "event" : "group";
    const budget = nearestVal(Number(body?.budget ?? 8), [4, 8, 12]);
    const radius = nearestVal(Number(body?.radius_km ?? 250), [150, 250, 400]);
    return fetchStatic(`./static-api/aperture_${target}_k${budget}_r${radius}.json`, options);
  }
  if (path === "/api/pipeline/run") return fetchStatic("./static-api/pipeline_run.json", options);
  if (path === "/api/refresh" || path === "/api/verify") return fetchStatic("./static-api/sources.json", options);
  return fetchStatic("./static-api/summary.json", options);
}

export async function getCatalog(_snapshotId = null, options = {}) {
  return fetchStatic("./static-api/catalog.json", options);
}

export async function getSources(options = {}) {
  return fetchStatic("./static-api/sources.json", options);
}

export async function getSource(sourceId, options = {}) {
  const data = await getSources(options);
  const items = (data && data.data && data.data.sources) || [];
  const match = items.find((s) => s.source_id === sourceId || s.id === sourceId) || null;
  return { ok: Boolean(match), data: match || {} };
}

export async function getHealth(options = {}) {
  return fetchStatic("./static-api/health.json", options);
}

export async function getConfig(options = {}) {
  return fetchStatic("./static-api/config.json", options);
}

export async function getSummary(options = {}) {
  return fetchStatic("./static-api/summary.json", options);
}

export async function getLatestEvent(options = {}) {
  return fetchStatic("./static-api/catalog_latest.json", options);
}

export async function getFocusCity(_plate = "35", options = {}) {
  return fetchStatic("./static-api/catalog_focus_35.json", options);
}

export async function getWorldMap(options = {}) {
  return fetchStatic("./static-api/map_world.json", options);
}

export async function getMethods(options = {}) {
  return fetchStatic("./static-api/methods.json", options);
}

export async function getSnapshots(options = {}) {
  return fetchStatic("./static-api/snapshots.json", options);
}

export async function getExperiments(options = {}) {
  return fetchStatic("./static-api/experiments.json", options);
}

export async function getExperiment(_experimentId, options = {}) {
  return fetchStatic("./static-api/experiments.json", options);
}

export async function runStrata(config, signal) {
  return postJSON("/api/strata/run", config, { signal });
}

export async function runOrbit(config, signal) {
  return postJSON("/api/orbit/run", config, { signal });
}

export async function runAperture(config, signal) {
  return postJSON("/api/aperture/run", config, { signal });
}

export async function refreshSources(options = {}) {
  return postJSON("/api/refresh", {}, options);
}

export async function verifySources(options = {}) {
  return postJSON("/api/verify", {}, options);
}

export function experimentExportUrl(_experimentId) {
  return "./static-api/experiments.json";
}

export function experimentCsvUrl(_experimentId) {
  return "./static-api/catalog.json";
}
"""
    (DOCS_DIR / "js" / "api.js").write_text(api_static, encoding="utf-8")


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def generate_qr_card(url: str, title: str, subtitle: str, out_path: Path) -> None:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_H,
        box_size=14,
        border=3,
    )
    qr.add_data(url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#07120E", back_color="#FFFFFF").convert("RGB")

    pad = 56
    header_h = 110
    footer_h = 84
    w = qr_img.width + pad * 2
    h = qr_img.height + pad + header_h + footer_h

    card = Image.new("RGB", (w, h), "#07120E")
    draw = ImageDraw.Draw(card)

    # Subtle emerald top border bar
    draw.rectangle([0, 0, w, 10], fill="#2EE59D")

    title_font = _load_font(34, bold=True)
    sub_font = _load_font(20, bold=False)
    url_font = _load_font(19, bold=False)

    tb = draw.textbbox((0, 0), title, font=title_font)
    draw.text(((w - (tb[2] - tb[0])) // 2, 28), title, fill="#F3FFF9", font=title_font)

    sb = draw.textbbox((0, 0), subtitle, font=sub_font)
    draw.text(((w - (sb[2] - sb[0])) // 2, 74), subtitle, fill="#7EF0C0", font=sub_font)

    # White rounded backing for crisp scan reliability
    qr_x = (w - qr_img.width) // 2
    qr_y = header_h + 8
    draw.rounded_rectangle(
        [qr_x - 14, qr_y - 14, qr_x + qr_img.width + 14, qr_y + qr_img.height + 14],
        radius=20,
        fill="#FFFFFF",
    )
    card.paste(qr_img, (qr_x, qr_y))

    ub = draw.textbbox((0, 0), url, font=url_font)
    draw.text(((w - (ub[2] - ub[0])) // 2, h - 54), url, fill="#B7D2C6", font=url_font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    card.save(out_path, "PNG")
    print(f"  QR -> {out_path.relative_to(ROOT)} ({card.width}x{card.height}px)")


def main() -> None:
    print("1) Copying web/ -> docs/")
    if DOCS_DIR.exists():
        shutil.rmtree(DOCS_DIR)
    shutil.copytree(ROOT / "web", DOCS_DIR)
    (DOCS_DIR / ".nojekyll").write_text("", encoding="utf-8")

    print("2) Exporting static API snapshots from live TELLURIC engines")
    from server import load_defaults
    ctx = AppContext(ROOT, load_defaults(ROOT))
    build_static_api(ctx)

    print("3) Patching docs/js/ for GitHub Pages relative paths")
    patch_docs_frontend()

    print("3b) Deploying brand-new simple UI (web/simple/*) as docs/ entry point")
    simple_dir = ROOT / "web" / "simple"
    for fname in ("index.html", "simple.css", "simple.js"):
        src = simple_dir / fname
        if src.is_file():
            shutil.copy2(src, DOCS_DIR / fname)

    print("4) Generating branded QR codes")
    generate_qr_card(
        LIVE_URL,
        "TELLURIC · Canlı Demo",
        "Küresel Sismik Zekâ Laboratuvarı",
        DOCS_DIR / "assets" / "telluric-live-qr.png",
    )
    generate_qr_card(
        LIVE_URL,
        "TELLURIC · Canlı Demo",
        "Küresel Sismik Zekâ Laboratuvarı",
        LINKEDIN_DIR / "telluric-live-qr.png",
    )
    generate_qr_card(
        REPO_URL,
        "TELLURIC · GitHub Repo",
        "Açık Kaynak · 28/28 Doğrulanmış Kaynak",
        LINKEDIN_DIR / "telluric-github-qr.png",
    )
    print("DONE.")


if __name__ == "__main__":
    main()
