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

    # Engine defaults for instant interactive views on GitHub Pages
    post_map = {
        "strata_default.json": ("/api/strata/run", {}),
        "orbit_origin.json": ("/api/orbit/run", {"replay": "origin"}),
        "orbit_revision_filtered.json": ("/api/orbit/run", {"replay": "revision_filtered"}),
        "aperture_default.json": ("/api/aperture/run", {}),
        "pipeline_run.json": ("/api/pipeline/run", {}),
    }
    for filename, (route, body) in post_map.items():
        status, payload = dispatch_post(ctx, route, body)
        if status != 200:
            raise RuntimeError(f"POST {route} {body} failed with status={status}")
        _write_json(STATIC_API_DIR / filename, payload)
        print(f"  POST {route} -> static-api/{filename} (HTTP {status})")


def patch_docs_frontend() -> None:
    showcase_path = DOCS_DIR / "js" / "views" / "showcase.js"
    showcase_src = showcase_path.read_text(encoding="utf-8")
    showcase_src = showcase_src.replace('"/assets/showcase/', '"./assets/showcase/')
    showcase_src = showcase_src.replace(
        '''const res = await fetch("/api/pipeline/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({})
        });''',
        'const res = await fetch("./static-api/pipeline_run.json", { headers: { Accept: "application/json" } });',
    )
    showcase_path.write_text(showcase_src, encoding="utf-8")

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

export async function postJSON(path, body, options = {}) {
  if (path === "/api/strata/run") return fetchStatic("./static-api/strata_default.json", options);
  if (path === "/api/orbit/run") {
    const mode = body && body.replay === "revision_filtered" ? "orbit_revision_filtered.json" : "orbit_origin.json";
    return fetchStatic(`./static-api/${mode}`, options);
  }
  if (path === "/api/aperture/run") return fetchStatic("./static-api/aperture_default.json", options);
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
