const DENSITY_STOPS = [
  [17, 34, 33],   // --density-0: #112221
  [25, 64, 58],   // --density-1: #19403A
  [34, 99, 90],   // --density-2: #22635A
  [49, 139, 121], // --density-3: #318B79
  [102, 187, 141],// --density-4: #66BB8D
  [180, 247, 151],// --density-5: #B4F797
  [240, 248, 178] // --density-6: #F0F8B2
];

export function densityColor(logRelativeDensity) {
  const t = Math.min(1, Math.max(0, (logRelativeDensity + 4) / 10));
  const scaled = t * (DENSITY_STOPS.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const c0 = DENSITY_STOPS[Math.min(idx, DENSITY_STOPS.length - 1)];
  const c1 = DENSITY_STOPS[Math.min(idx + 1, DENSITY_STOPS.length - 1)];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * frac),
    Math.round(c0[1] + (c1[1] - c0[1]) * frac),
    Math.round(c0[2] + (c1[2] - c0[2]) * frac)
  ];
}

export function drawDensity(ctx, grid, viewport, opacity = 0.78) {
  if (!grid || !Array.isArray(grid.values) || !grid.width || !grid.height) return;
  const { width, height, values } = grid;
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const octx = off.getContext("2d");
  const img = octx.createImageData(width, height);
  const data = img.data;

  const alphaByte = Math.round(Math.min(1, Math.max(0, opacity)) * 255);
  for (let i = 0; i < width * height; i++) {
    const v = values[i];
    const [r, g, b] = densityColor(Number.isFinite(v) ? v : -4);
    const p = i * 4;
    data[p] = r;
    data[p + 1] = g;
    data[p + 2] = b;
    data[p + 3] = alphaByte;
  }
  octx.putImageData(img, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(off, viewport.offsetX, viewport.offsetY, viewport.width, viewport.height);
  ctx.restore();
}
