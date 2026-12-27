/**
 * Pure Canvas 2D Orthographic 3D Rotating Earth Globe (zero external deps, zero WebGL failures).
 * Uses real Natural Earth 110m (SRC-04), real USGS events (SRC-01), and İzmir reference (SRC-03).
 */
import { createElement } from "../format.js";

const DEG = Math.PI / 180;

function orthoProject(lonDeg, latDeg, centerLonDeg, centerLatDeg, cx, cy, R) {
  const lam = lonDeg * DEG;
  const phi = latDeg * DEG;
  const lam0 = centerLonDeg * DEG;
  const phi0 = centerLatDeg * DEG;
  const dLam = lam - lam0;
  const cosC = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLam);
  const x = cx + R * Math.cos(phi) * Math.sin(dLam);
  const y = cy - R * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLam));
  return { x, y, visible: cosC >= 0, depth: cosC };
}

export function createGlobe3D(container, { worldMap, events = [], focusCity = null } = {}) {
  const viewportEl = createElement("div", { className: "map-viewport" });
  const canvas = createElement("canvas", {
    className: "map-canvas",
    role: "img",
    "aria-label": "Etkileşimli 3B küresel deprem küresi"
  });

  let centerLon = 27.1428; // Start centered smoothly on Türkiye / İzmir
  let centerLat = 30.0;
  let zoom = 1.0;
  let spinning = true;
  let rafId = null;
  let lastTs = 0;

  const spinBtn = createElement("button", {
    type: "button",
    className: "map-zoom-btn map-zoom-btn--text",
    textContent: "Durdur",
    title: "Küre dönüşünü başlat/durdur",
    onClick: () => {
      spinning = !spinning;
      spinBtn.textContent = spinning ? "Durdur" : "Döndür";
    }
  });

  const controlsEl = createElement("div", { className: "map-zoom-controls" }, [
    createElement("button", {
      type: "button",
      className: "map-zoom-btn",
      textContent: "+",
      "aria-label": "Küreyi yakınlaştır",
      onClick: () => { zoom = Math.min(2.8, zoom * 1.25); draw(); }
    }),
    createElement("button", {
      type: "button",
      className: "map-zoom-btn",
      textContent: "−",
      "aria-label": "Küreyi uzaklaştır",
      onClick: () => { zoom = Math.max(0.75, zoom / 1.25); draw(); }
    }),
    createElement("button", {
      type: "button",
      className: "map-zoom-btn map-zoom-btn--text",
      textContent: "İzmir",
      onClick: () => { spinning = false; spinBtn.textContent = "Döndür"; centerLon = 27.1428; centerLat = 38.4237; draw(); }
    }),
    spinBtn
  ]);

  viewportEl.append(canvas, controlsEl);
  container.replaceChildren(viewportEl);

  function draw() {
    const rect = viewportEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || 600));
    const h = Math.max(220, Math.round(rect.height || 340));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#090F0E";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.43 * zoom;

    // Ocean disk
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = "#0D1A18";
    ctx.fill();
    ctx.strokeStyle = "rgba(180, 247, 151, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.clip();

    // Graticule
    ctx.strokeStyle = "rgba(147, 166, 157, 0.14)";
    ctx.lineWidth = 1;
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let started = false;
      for (let lat = -85; lat <= 85; lat += 5) {
        const p = orthoProject(lon, lat, centerLon, centerLat, cx, cy, R);
        if (p.visible) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 5) {
        const p = orthoProject(lon, lat, centerLon, centerLat, cx, cy, R);
        if (p.visible) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
        } else {
          started = false;
        }
      }
      ctx.stroke();
    }

    // Natural Earth countries
    if (worldMap && Array.isArray(worldMap.features)) {
      ctx.fillStyle = "#1B2E29";
      ctx.strokeStyle = "#3B544A";
      ctx.lineWidth = 0.7;
      for (const feat of worldMap.features) {
        const geom = feat?.geometry;
        if (!geom?.coordinates) continue;
        const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
        for (const poly of polys) {
          const ring = poly[0];
          if (!Array.isArray(ring) || ring.length < 3) continue;
          ctx.beginPath();
          let started = false;
          for (const c of ring) {
            const p = orthoProject(c[0], c[1], centerLon, centerLat, cx, cy, R);
            if (p.visible) {
              if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
            } else {
              started = false;
            }
          }
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Real USGS earthquakes
    for (const ev of events) {
      const p = orthoProject(ev.lon, ev.lat, centerLon, centerLat, cx, cy, R);
      if (!p.visible) continue;
      const r = Math.max(2.0, Math.min(7.5, ((ev.mag ?? 4.5) - 4.0) * 1.9)) * Math.sqrt(zoom);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(180, 247, 151, ${0.45 + 0.55 * p.depth})`;
      ctx.fill();
    }

    // İzmir amber beacon
    if (focusCity) {
      const fLat = Number(focusCity.latitude ?? focusCity.lat);
      const fLon = Number(focusCity.longitude ?? focusCity.lon);
      if (Number.isFinite(fLat) && Number.isFinite(fLon)) {
        const p = orthoProject(fLon, fLat, centerLon, centerLat, cx, cy, R);
        if (p.visible) {
          const d = 7;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - d);
          ctx.lineTo(p.x + d, p.y);
          ctx.lineTo(p.x, p.y + d);
          ctx.lineTo(p.x - d, p.y);
          ctx.closePath();
          ctx.fillStyle = "#FFB76C";
          ctx.fill();
          ctx.strokeStyle = "#F3F6EE";
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function tick(ts) {
    if (lastTs === 0) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (spinning) {
      centerLon = ((centerLon - dt * 10) + 540) % 360 - 180;
    }
    draw();
    rafId = requestAnimationFrame(tick);
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const onDown = (e) => {
    if (e.button !== 0) return;
    dragging = true;
    spinning = false;
    spinBtn.textContent = "Döndür";
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.classList.add("is-dragging");
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    centerLon = ((centerLon - dx * 0.35 / zoom) + 540) % 360 - 180;
    centerLat = Math.max(-80, Math.min(80, centerLat + dy * 0.35 / zoom));
    draw();
  };
  const onUp = () => {
    dragging = false;
    canvas.classList.remove("is-dragging");
  };
  const onWheel = (e) => {
    e.preventDefault();
    zoom = Math.max(0.75, Math.min(2.8, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    draw();
  };

  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(draw) : null;
  if (ro) ro.observe(viewportEl);

  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (reduced) spinning = false;
  spinBtn.textContent = spinning ? "Durdur" : "Döndür";
  rafId = requestAnimationFrame(tick);

  return {
    destroy: () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
    }
  };
}
