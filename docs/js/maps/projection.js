export function normalizeLongitude(lon) {
  let v = Number(lon);
  if (!Number.isFinite(v)) return 0;
  while (v > 180) v -= 360;
  while (v < -180) v += 360;
  return v;
}

export function fitWorld(width, height) {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const targetRatio = 2;
  let drawW = w;
  let drawH = w / targetRatio;
  if (drawH > h) {
    drawH = h;
    drawW = h * targetRatio;
  }
  return {
    width: drawW,
    height: drawH,
    offsetX: (w - drawW) / 2,
    offsetY: (h - drawH) / 2
  };
}

export function project(lon, lat, viewport) {
  const nLon = normalizeLongitude(lon);
  const cLat = Math.max(-90, Math.min(90, Number(lat) || 0));
  const x = viewport.offsetX + viewport.width * ((nLon + 180) / 360);
  const y = viewport.offsetY + viewport.height * ((90 - cLat) / 180);
  return { x, y };
}

export function unproject(x, y, viewport) {
  const lon = ((x - viewport.offsetX) / viewport.width) * 360 - 180;
  const lat = 90 - ((y - viewport.offsetY) / viewport.height) * 180;
  return {
    lon: normalizeLongitude(lon),
    lat: Math.max(-90, Math.min(90, lat))
  };
}
