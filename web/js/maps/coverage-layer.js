import { haversineKm } from "../format.js";
import { project } from "./projection.js";

export function drawCoverage(ctx, centers, radiusKm, viewport, options = {}) {
  if (!Array.isArray(centers) || !centers.length || !Number.isFinite(radiusKm)) return;
  const {
    strokeColor = "#B4F797",
    fillColor = "rgba(180, 247, 151, 0.14)",
    dashed = false,
    showLabels = true
  } = options;

  // Raster fill using haversine distance (SRC-11)
  const w = 180;
  const h = 90;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  const img = octx.createImageData(w, h);
  const isAmber = strokeColor.toLowerCase().includes("ffb76c");
  const fr = isAmber ? 255 : 180;
  const fg = isAmber ? 183 : 247;
  const fb = isAmber ? 108 : 151;

  for (let row = 0; row < h; row++) {
    const lat = 89 - row * 2;
    for (let col = 0; col < w; col++) {
      const lon = -179 + col * 2;
      let covered = false;
      for (const c of centers) {
        const d = haversineKm(lat, lon, c.lat, c.lon);
        if (d !== null && d <= radiusKm) {
          covered = true;
          break;
        }
      }
      if (covered) {
        const idx = (row * w + col) * 4;
        img.data[idx] = fr;
        img.data[idx + 1] = fg;
        img.data[idx + 2] = fb;
        img.data[idx + 3] = 36;
      }
    }
  }
  octx.putImageData(img, 0, 0);

  ctx.save();
  ctx.drawImage(off, viewport.offsetX, viewport.offsetY, viewport.width, viewport.height);

  // Draw crisp approximate outlines and numbered markers
  const degLat = (radiusKm / 6371.0) * (180 / Math.PI);
  for (const c of centers) {
    const cosLat = Math.max(0.18, Math.cos((c.lat * Math.PI) / 180));
    const degLon = degLat / cosLat;
    const p = project(c.lon, c.lat, viewport);
    const rx = (degLon / 360) * viewport.width;
    const ry = (degLat / 180) * viewport.height;

    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = dashed ? 1.5 : 1.8;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.max(6, rx), Math.max(6, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (showLabels && c.order !== undefined) {
      ctx.save();
      ctx.fillStyle = strokeColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#102414";
      ctx.font = '700 10px "IBM Plex Mono", Consolas, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(c.order), p.x, p.y + 0.5);
      ctx.restore();
    }
  }
  ctx.restore();
}
