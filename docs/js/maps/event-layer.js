import { project } from "./projection.js";

const CLUSTER_COLORS = [
  "#A8F58B",
  "#70DCD5",
  "#FFD080",
  "#F6A4B9",
  "#A7C8FF",
  "#E2B5FF"
];

export function magnitudeRadius(mag) {
  const m = Number.isFinite(mag) ? mag : 4.5;
  return Math.max(2.5, Math.min(9, 2.5 + 1.5 * (m - 4.5)));
}

export function clusterColor(clusterId) {
  if (!clusterId) return "#82978D";
  const num = parseInt(String(clusterId).replace(/\D+/g, ""), 10);
  if (Number.isNaN(num) || num <= 0) return CLUSTER_COLORS[0];
  return CLUSTER_COLORS[(num - 1) % CLUSTER_COLORS.length];
}

export function drawIzmirMarker(ctx, focusCity, viewport) {
  if (!focusCity) return;
  const lat = Number(focusCity.latitude ?? focusCity.lat);
  const lon = Number(focusCity.longitude ?? focusCity.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
  const p = project(lon, lat, viewport);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#FFB76C";
  ctx.strokeStyle = "#090F0E";
  ctx.lineWidth = 1.5;
  ctx.fillRect(-5, -5, 10, 10);
  ctx.strokeRect(-5, -5, 10, 10);
  ctx.restore();

  ctx.save();
  ctx.font = '600 10px "IBM Plex Mono", Consolas, monospace';
  ctx.fillStyle = "#FFB76C";
  ctx.fillText("İZMİR", p.x + 8, p.y + 3);
  ctx.restore();
}

export function drawEvents(ctx, events, options = {}) {
  const {
    viewport,
    selectedId = null,
    memberMap = null,
    representativeIds = null,
    showNoise = true,
    showReps = true,
    mode = "observed",
    heldOutIds = null
  } = options;

  const rendered = [];
  if (!Array.isArray(events) || !viewport) return rendered;

  ctx.save();
  for (const ev of events) {
    if (!ev || !Number.isFinite(ev.lon) || !Number.isFinite(ev.lat)) continue;
    const member = memberMap ? memberMap[ev.id] : null;
    const role = member?.role || null;
    if (role === "noise" && !showNoise) continue;

    const p = project(ev.lon, ev.lat, viewport);
    const r = magnitudeRadius(ev.mag);
    const isSelected = selectedId && ev.id === selectedId;
    const isRep = showReps && representativeIds && representativeIds.has(ev.id);
    const isHeldOut = mode === "heldout" || (heldOutIds && heldOutIds.has(ev.id));

    let fill = "#B4F797";
    if (memberMap) {
      fill = clusterColor(member?.cluster_id);
    } else if (isHeldOut) {
      fill = "#F5E7B0";
    }

    if (isHeldOut && mode === "heldout") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#F5E7B0";
      ctx.strokeStyle = "#090F0E";
      ctx.lineWidth = 1;
      const s = Math.max(4, r);
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    } else if (role === "noise") {
      ctx.strokeStyle = "#82978D";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 3, p.y - 3);
      ctx.lineTo(p.x + 3, p.y + 3);
      ctx.moveTo(p.x + 3, p.y - 3);
      ctx.lineTo(p.x - 3, p.y + 3);
      ctx.stroke();
    } else if (role === "border") {
      ctx.strokeStyle = fill;
      ctx.lineWidth = 1.8;
      ctx.fillStyle = "rgba(9, 15, 14, 0.7)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = fill;
      ctx.globalAlpha = memberMap ? 0.92 : 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(9, 15, 14, 0.65)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    if (isRep) {
      ctx.strokeStyle = "#F3F6EE";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isSelected) {
      ctx.strokeStyle = "#FFB76C";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    rendered.push({ event: ev, x: p.x, y: p.y, r });
  }
  ctx.restore();
  return rendered;
}

export function pickEvent(x, y, renderedPoints, radius = 10) {
  if (!Array.isArray(renderedPoints) || !renderedPoints.length) return null;
  let best = null;
  let bestDist = Infinity;
  for (const pt of renderedPoints) {
    const dx = x - pt.x;
    const dy = y - pt.y;
    const dist = Math.hypot(dx, dy);
    const hitR = Math.max(radius, (pt.r || 4) + 5);
    if (dist <= hitR && dist < bestDist) {
      bestDist = dist;
      best = pt.event;
    }
  }
  return best;
}
