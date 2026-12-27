import { createElement } from "../format.js";
import { fitWorld, project } from "./projection.js";

export function resizeCanvas(canvas, width, height, dpr = window.devicePixelRatio || 1) {
  const clampedDpr = Math.min(2, Math.max(1, dpr));
  const targetW = Math.max(1, Math.round(width * clampedDpr));
  const targetH = Math.max(1, Math.round(height * clampedDpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(clampedDpr, 0, 0, clampedDpr, 0, 0);
  return { ctx, width, height, dpr: clampedDpr };
}

export function drawGraticule(ctx, viewport) {
  ctx.save();
  ctx.strokeStyle = "rgba(147, 166, 157, 0.15)";
  ctx.lineWidth = 1;

  for (let lon = -180; lon <= 180; lon += 30) {
    const a = project(lon, 90, viewport);
    const b = project(lon, -90, viewport);
    ctx.beginPath();
    ctx.moveTo(Math.round(a.x) + 0.5, a.y);
    ctx.lineTo(Math.round(b.x) + 0.5, b.y);
    ctx.stroke();
  }

  for (let lat = -60; lat <= 60; lat += 30) {
    const a = project(-180, lat, viewport);
    const b = project(180, lat, viewport);
    ctx.beginPath();
    ctx.moveTo(a.x, Math.round(a.y) + 0.5);
    ctx.lineTo(b.x, Math.round(b.y) + 0.5);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(182, 195, 188, 0.55)";
  ctx.font = '10px "IBM Plex Mono", Consolas, monospace';
  for (let lon = -150; lon <= 150; lon += 60) {
    const p = project(lon, -86, viewport);
    ctx.fillText(`${lon}°`, p.x + 3, p.y - 3);
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const p = project(-178, lat, viewport);
    ctx.fillText(`${lat}°`, p.x + 2, p.y - 3);
  }
  ctx.restore();
}

function drawRing(ctx, ring, viewport) {
  if (!Array.isArray(ring) || ring.length < 2) return;
  let started = false;
  let prevLon = null;
  for (const coord of ring) {
    if (!Array.isArray(coord) || coord.length < 2) continue;
    const lon = coord[0];
    const lat = coord[1];
    const p = project(lon, lat, viewport);
    if (!started || (prevLon !== null && Math.abs(lon - prevLon) > 180)) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
    prevLon = lon;
  }
}

export function drawCountries(ctx, geojson, viewport) {
  if (!geojson || !Array.isArray(geojson.features)) return false;
  ctx.save();
  ctx.fillStyle = "#1B2E29";
  ctx.strokeStyle = "#3B544A";
  ctx.lineWidth = 0.7;

  for (const feature of geojson.features) {
    const geom = feature?.geometry;
    if (!geom || !geom.coordinates) continue;
    ctx.beginPath();
    if (geom.type === "Polygon") {
      for (const ring of geom.coordinates) {
        drawRing(ctx, ring, viewport);
      }
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          drawRing(ctx, ring, viewport);
        }
      }
    }
    ctx.fill("evenodd");
    ctx.stroke();
  }
  ctx.restore();
  return true;
}

export function createMap(container, options = {}) {
  const viewportEl = createElement("div", { className: "map-viewport" });
  const canvas = createElement("canvas", {
    className: "map-canvas",
    role: "img",
    "aria-label": options.ariaLabel || "Küresel deprem gözlem haritası"
  });
  const overlayEl = createElement("div", { className: "map-status-overlay" });

  let rafId = null;
  let zoom = 1;
  let centerLon = 0;
  let centerLat = 0;
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 12;

  let currentViewport = fitWorld(600, 300);
  let renderFn = options.onRender || null;

  const zoomReadout = createElement("span", {
    className: "map-zoom-readout",
    textContent: "1,0×"
  });

  function computeViewport(w, h) {
    const base = fitWorld(w, h);
    if (zoom <= 1.001) {
      zoom = 1;
      centerLon = 0;
      centerLat = 0;
      return base;
    }
    const drawW = base.width * zoom;
    const drawH = base.height * zoom;
    const halfSpanLon = 180 / zoom;
    const halfSpanLat = 90 / zoom;
    centerLon = Math.max(-180 + halfSpanLon, Math.min(180 - halfSpanLon, centerLon));
    centerLat = Math.max(-90 + halfSpanLat, Math.min(90 - halfSpanLat, centerLat));
    const offsetX = w / 2 - drawW * ((centerLon + 180) / 360);
    const offsetY = h / 2 - drawH * ((90 - centerLat) / 180);
    return { width: drawW, height: drawH, offsetX, offsetY };
  }

  function updateZoomLabel() {
    zoomReadout.textContent = `${zoom.toFixed(1).replace(".", ",")}×`;
  }

  function setView(nextZoom, nextLon = centerLon, nextLat = centerLat) {
    zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    centerLon = nextLon;
    centerLat = nextLat;
    updateZoomLabel();
    scheduleRender();
  }

  function zoomAt(factor, clientX = null, clientY = null) {
    const rect = viewportEl.getBoundingClientRect();
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
    if (Math.abs(nextZoom - zoom) < 0.001) return;
    if (clientX !== null && clientY !== null && currentViewport.width > 0) {
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const anchorLon = ((px - currentViewport.offsetX) / currentViewport.width) * 360 - 180;
      const anchorLat = 90 - ((py - currentViewport.offsetY) / currentViewport.height) * 180;
      const base = fitWorld(rect.width || 600, rect.height || 300);
      const nextW = base.width * nextZoom;
      const nextH = base.height * nextZoom;
      const fracX = (anchorLon + 180) / 360;
      const fracY = (90 - anchorLat) / 180;
      const nextOffsetX = px - nextW * fracX;
      const nextOffsetY = py - nextH * fracY;
      centerLon = ((rect.width / 2 - nextOffsetX) / nextW) * 360 - 180;
      centerLat = 90 - ((rect.height / 2 - nextOffsetY) / nextH) * 180;
    }
    zoom = nextZoom;
    updateZoomLabel();
    scheduleRender();
  }

  const controlsEl = createElement("div", {
    className: "map-zoom-controls",
    role: "group",
    "aria-label": "Harita yakınlaştırma kontrolleri"
  }, [
    createElement("button", {
      type: "button",
      className: "map-zoom-btn",
      title: "Yakınlaştır",
      "aria-label": "Haritayı yakınlaştır",
      textContent: "+",
      onClick: () => zoomAt(1.6)
    }),
    createElement("button", {
      type: "button",
      className: "map-zoom-btn",
      title: "Uzaklaştır",
      "aria-label": "Haritayı uzaklaştır",
      textContent: "−",
      onClick: () => zoomAt(1 / 1.6)
    }),
    createElement("button", {
      type: "button",
      className: "map-zoom-btn map-zoom-btn--text",
      title: "İzmir ve Ege'ye odaklan",
      textContent: "İzmir",
      onClick: () => setView(5.5, 27.1428, 38.4237)
    }),
    createElement("button", {
      type: "button",
      className: "map-zoom-btn map-zoom-btn--text",
      title: "Tüm dünyayı göster",
      textContent: "Sıfırla",
      onClick: () => setView(1, 0, 0)
    }),
    zoomReadout
  ]);

  viewportEl.append(canvas, overlayEl, controlsEl);
  container.replaceChildren(viewportEl);

  function scheduleRender() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const rect = viewportEl.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width || 600));
      const h = Math.max(150, Math.round(rect.height || 300));
      const { ctx } = resizeCanvas(canvas, w, h, window.devicePixelRatio || 1);
      currentViewport = computeViewport(w, h);
      ctx.fillStyle = "#0B1413";
      ctx.fillRect(0, 0, w, h);
      if (typeof renderFn === "function") {
        renderFn(ctx, currentViewport, { width: w, height: h });
      }
    });
  }

  // Wheel zoom
  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.25 : 1 / 1.25;
    zoomAt(factor, e.clientX, e.clientY);
  };

  // Drag pan
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;

  const onPointerDown = (e) => {
    if (e.button !== 0 || zoom <= 1.001) return;
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.classList.add("is-dragging");
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (currentViewport.width > 0 && currentViewport.height > 0) {
      centerLon -= (dx / currentViewport.width) * 360;
      centerLat += (dy / currentViewport.height) * 180;
      scheduleRender();
    }
  };

  const onPointerUp = () => {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove("is-dragging");
  };

  const onDoubleClick = (e) => {
    zoomAt(1.8, e.clientX, e.clientY);
  };

  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("dblclick", onDoubleClick);

  const ro = typeof ResizeObserver === "function"
    ? new ResizeObserver(() => scheduleRender())
    : null;
  if (ro) ro.observe(viewportEl);

  scheduleRender();

  return {
    canvas,
    viewportEl,
    overlayEl,
    getViewport: () => currentViewport,
    focusOn: (lon, lat, targetZoom = 4.5) => setView(targetZoom, lon, lat),
    resetView: () => setView(1, 0, 0),
    setRenderer: (fn) => {
      renderFn = fn;
      scheduleRender();
    },
    setStatusChips: (chips) => {
      overlayEl.replaceChildren(
        ...(chips || []).filter(Boolean).map((text) =>
          createElement("span", { className: "map-chip", textContent: text })
        )
      );
    },
    redraw: scheduleRender,
    destroy: () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("dblclick", onDoubleClick);
    }
  };
}
