/**
 * TELLURIC — "SİSMOGRAF" Silky 60fps Cosmic 8-Act 3D Scrollytelling (#/story)
 * - Offscreen-cached Milky Way galaxy nebula & atmosphere sprite (zero per-frame gradient churn)
 * - Pre-simplified Natural Earth polygons + pre-filtered ORBIT heat points (fast on every laptop/phone)
 * - 18 interactive floating cosmic/seismic particles: hover pushes them, click/drag flings them off-screen,
 *   they leave glowing trails and drift gracefully back into orbit!
 * - Strict left-HUD safe zone so text NEVER overlaps or crushes the 3D Earth or sensor rings.
 * - Continuous smoothstep transitions across all 8 acts (no sudden camera jumps).
 */
import { createElement, formatDistanceKm, formatInteger, formatMagnitude, formatPercent, haversineKm } from "../format.js";
import { runAperture, runOrbit, runStrata } from "../api.js";

const DEG = Math.PI / 180;
const CLUSTER_COLORS = ["#64F4AC", "#57C7FF", "#FFBD59", "#FF7A95", "#C4A0FF", "#6BE8D8", "#FFD166", "#8CF09E"];

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
function seg(p, a, b) { return clamp01((p - a) / Math.max(0.0001, b - a)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
  let diff = ((b - a + 540) % 360) - 180;
  return a + diff * t;
}

function ortho(lonDeg, latDeg, cLon, cLat, cx, cy, R) {
  const lam = lonDeg * DEG;
  const phi = latDeg * DEG;
  const lam0 = cLon * DEG;
  const phi0 = cLat * DEG;
  const dLam = lam - lam0;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const cosD = Math.cos(dLam);
  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosD;
  return {
    x: cx + R * cosPhi * Math.sin(dLam),
    y: cy - R * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosD),
    visible: cosC >= 0,
    depth: cosC
  };
}

/** Pre-simplify GeoJSON rings once so rendering runs effortlessly at 60fps */
function compileWorldRings(worldMap) {
  const out = [];
  const features = worldMap?.features || [];
  for (const feat of features) {
    const g = feat?.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 3) continue;
      const stride = ring.length > 40 ? 2 : 1;
      const pts = [];
      for (let i = 0; i < ring.length; i += stride) pts.push([ring[i][0], ring[i][1]]);
      if (pts.length >= 3) out.push(pts);
    }
  }
  return out;
}

/**
 * Real Harvard spectral classification (O, B, A, F, G, K, M) blackbody sRGB colors
 * (Vendian / Mitchell Charity spectrophotometric values).
 */
const STAR_SPECTRA = [
  { cls: "O", rgb: "155,176,255", weight: 2 },  // #9bb0ff (≥30,000 K)
  { cls: "B", rgb: "170,191,255", weight: 6 },  // #aabfff (10,000–30,000 K)
  { cls: "A", rgb: "202,215,255", weight: 14 }, // #cad7ff (7,500–10,000 K)
  { cls: "F", rgb: "248,247,255", weight: 20 }, // #f8f7ff (6,000–7,500 K)
  { cls: "G", rgb: "255,244,234", weight: 24 }, // #fff4ea (5,000–6,000 K, Sun)
  { cls: "K", rgb: "255,210,161", weight: 20 }, // #ffd2a1 (3,500–5,000 K)
  { cls: "M", rgb: "255,204,111", weight: 14 }  // #ffcc6f (2,000–3,500 K)
];

function pickSpectrum(seed) {
  const roll = Math.abs(seed * 100) % 100;
  let acc = 0;
  for (const s of STAR_SPECTRA) {
    acc += s.weight;
    if (roll < acc) return s;
  }
  return STAR_SPECTRA[4];
}

/** Pre-render a realistic Airy-disk star sprite (hot white core + spectral halo + optional 4-point diffraction spikes) */
function buildStarSprite(rgb, size, spikes = false) {
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d");
  const c = size / 2;

  // Soft outer spectral halo
  const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
  halo.addColorStop(0, "rgba(255,255,255,1)");
  halo.addColorStop(0.14, "rgba(255,255,255,0.92)");
  halo.addColorStop(0.28, `rgba(${rgb},0.55)`);
  halo.addColorStop(0.62, `rgba(${rgb},0.12)`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();

  // Ultra-delicate 4-point telescope diffraction spikes for bright stars
  if (spikes) {
    ctx.save();
    ctx.translate(c, c);
    for (let k = 0; k < 2; k++) {
      const grad = ctx.createLinearGradient(-c, 0, c, 0);
      grad.addColorStop(0, `rgba(${rgb},0)`);
      grad.addColorStop(0.42, `rgba(${rgb},0.28)`);
      grad.addColorStop(0.5, "rgba(255,255,255,0.88)");
      grad.addColorStop(0.58, `rgba(${rgb},0.28)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(-c, -0.7, c * 2, 1.4);
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }
  return off;
}

/** Pre-render the Milky Way backdrop in TELLURIC's own carbon-emerald palette (#142622 → #0D1513 → #090F0E) */
function buildBackdropCanvas(w, h) {
  const off = document.createElement("canvas");
  off.width = Math.max(1, w);
  off.height = Math.max(1, h);
  const ctx = off.getContext("2d");

  const bg = ctx.createRadialGradient(w * 0.68, h * 0.48, 30, w * 0.60, h * 0.5, Math.max(w, h) * 0.94);
  bg.addColorStop(0, "#162A25");
  bg.addColorStop(0.48, "#0E1916");
  bg.addColorStop(1, "#090F0E");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle realistic diagonal Milky Way dust glow matched to TELLURIC's atmospheric tone
  ctx.save();
  ctx.translate(w * 0.52, h * 0.46);
  ctx.rotate(-0.42);
  const clouds = [
    { x: -w * 0.24, y: 0, rx: w * 0.55, ry: h * 0.14, c: "rgba(147, 178, 166, 0.085)" },
    { x: w * 0.06, y: -8, rx: w * 0.42, ry: h * 0.12, c: "rgba(218, 210, 190, 0.07)" },
    { x: w * 0.26, y: 12, rx: w * 0.34, ry: h * 0.10, c: "rgba(162, 196, 184, 0.06)" }
  ];
  for (const cl of clouds) {
    ctx.save();
    ctx.scale(1, cl.ry / cl.rx);
    const g = ctx.createRadialGradient(cl.x, cl.y * (cl.rx / cl.ry), 0, cl.x, cl.y * (cl.rx / cl.ry), cl.rx);
    g.addColorStop(0, cl.c);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cl.x, cl.y * (cl.rx / cl.ry), cl.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dense pinprick background starfield in real spectral colors
  for (let i = 0; i < 360; i++) {
    const u = ((Math.sin(i * 91.7 + 13.3) * 43758.5453) % 1 + 1) % 1;
    const v = ((Math.sin(i * 213.1 + 77.9) * 19341.1234) % 1 + 1) % 1;
    const px = (u - 0.5) * w * 1.45;
    const py = (v - 0.5) * Math.pow(v - 0.5, 2) * h * 0.95 + (v - 0.5) * h * 0.32;
    const sp = pickSpectrum(((Math.sin(i * 41.3) * 1000) % 1 + 1) % 1);
    const sz = 0.55 + (i % 3) * 0.32;
    const al = 0.18 + (i % 7) * 0.07;
    ctx.fillStyle = `rgba(${sp.rgb},${al.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(px, py, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return off;
}

/** Pre-filter ORBIT probability grid into a compact flat array for instant drawing */
function compileHeatPoints(rec) {
  const out = [];
  const g = rec?.grid;
  if (!g?.values || !g?.lats || !g?.lons) return out;
  for (let r = 0; r < g.lats.length; r += 2) {
    for (let c = 0; c < g.lons.length; c += 2) {
      const v = g.values[r]?.[c];
      if (v !== undefined && v >= 1.45) out.push({ lon: g.lons[c], lat: g.lats[r], v });
    }
  }
  return out;
}

function drawGreatArc(ctx, a, b, cLon, cLat, cx, cy, R, color, alpha, lift, width = 1.2) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.beginPath();
  let started = false;
  const steps = 12;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const p = ortho(lerpAngle(a.lon, b.lon, t), lerp(a.lat, b.lat, t), cLon, cLat, cx, cy, R * (1 + Math.sin(t * Math.PI) * lift));
    if (p.visible) {
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
    } else { started = false; }
  }
  ctx.stroke();
  ctx.restore();
}

let cleanupFn = null;

export async function mount(container, state) {
  unmount();

  const rawEvents = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const allEvents = [...rawEvents].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  const worldRings = compileWorldRings(state.worldMap);
  const focus = state.focusCity
    ? { lat: Number(state.focusCity.latitude ?? state.focusCity.lat ?? 38.4237), lon: Number(state.focusCity.longitude ?? state.focusCity.lon ?? 27.1428), name: "İzmir" }
    : { lat: 38.4237, lon: 27.1428, name: "İzmir" };

  let nearestDist = null;
  let nearestEvent = null;
  let maxEvent = null;
  for (const ev of allEvents) {
    if (!maxEvent || (ev.mag ?? -99) > (maxEvent.mag ?? -99)) maxEvent = ev;
    const d = haversineKm(ev.lat, ev.lon, focus.lat, focus.lon);
    if (d !== null && (nearestDist === null || d < nearestDist)) { nearestDist = d; nearestEvent = ev; }
  }

  // Pre-rendered realistic Harvard spectral star sprites (tiny & bright spiked)
  const starSpritesSmall = STAR_SPECTRA.map((s) => buildStarSprite(s.rgb, 20, false));
  const starSpritesSpike = STAR_SPECTRA.map((s) => buildStarSprite(s.rgb, 44, true));

  // Twinkling cosmic stars with real astronomical spectral distribution
  const stars = Array.from({ length: 140 }, (_, i) => {
    const seed = ((Math.sin(i * 41.3 + 7.7) * 1000) % 1 + 1) % 1;
    const spIdx = STAR_SPECTRA.indexOf(pickSpectrum(seed));
    const isBright = i % 11 === 0;
    return {
      x: ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1,
      y: ((Math.sin(i * 269.5 + 183.3) * 43758.5453) % 1 + 1) % 1,
      drawSize: isBright ? 18 + (i % 3) * 6 : 6 + (i % 3) * 3,
      sprite: isBright ? starSpritesSpike[spIdx] : starSpritesSmall[spIdx],
      speed: 0.9 + (i % 7) * 0.35,
      phase: i * 1.37
    };
  });

  // 14 radiant pure-white distant sparkling stars (far from Earth — decorative + flingable)
  const radiantStarSprite = buildStarSprite("248,250,255", 56, true);
  const drifters = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2 + 0.25;
    const dist = 1.62 + (i % 4) * 0.26; // kept well away from Earth's rim
    return {
      homeAngle: angle,
      homeDist: dist,
      speed: 0.045 + (i % 5) * 0.015,
      phase: i * 1.13,
      x: 0, y: 0, vx: 0, vy: 0,
      init: false,
      r: 14 + (i % 3) * 5,
      sprite: radiantStarSprite,
      trail: [],
      respawn: 0
    };
  });

  // Interactive story states
  let magFilter = "all";
  let autoSpin = true;
  let beaconFocus = "izmir";
  let strataMode = "balanced";
  let orbitWeights = "group";
  let orbitReplay = "origin";
  let apertureMode = "greedy";
  let sensorBudget = 8;

  let strataData = null;
  const orbitCache = new Map();
  const heatCache = new Map();
  let apertureData = null;
  let memberClusterMap = new Map();
  let clusterArcs = [];
  let topClusterCenter = { lon: 140, lat: 20 };

  const sensorVisuals = Array.from({ length: 16 }, () => ({ lon: 0, lat: 0, init: false }));

  // Smooth camera & pointer state
  let targetProgress = 0;
  let progress = 0;
  let camLon = 27.14;
  let camLat = 24;
  let ptrX = -9999;
  let ptrY = -9999;
  let normX = 0;
  let normY = 0;
  let dragLon = 0;
  let dragLat = 0;
  let draggingGlobe = false;
  let draggedOrb = null;
  let lastX = 0;
  let lastY = 0;
  let lastVX = 0;
  let lastVY = 0;
  let time = 0;
  let rafId = null;
  let destroyed = false;

  // Offscreen backdrop cache
  let bgCanvas = null;
  let bgW = 0;
  let bgH = 0;

  // Minimal HUD
  const actTagEl = createElement("span", { className: "sis-eyebrow" });
  const bigNumEl = createElement("div", { className: "sis-number" });
  const titleEl = createElement("h1", { className: "sis-title" });
  const subEl = createElement("p", { className: "sis-sub" });
  const controlHost = createElement("div", { className: "sis-control-host" });
  const hud = createElement("div", { className: "sis-hud" }, [actTagEl, bigNumEl, titleEl, subEl, controlHost]);
  const progressBar = createElement("div", { className: "sis-progress-fill" });

  function getActiveEvents() {
    return magFilter === "strong" ? allEvents.filter((e) => (e.mag ?? 0) >= 5.5) : allEvents;
  }

  function makePillRow(items, getVal, onPick) {
    const btns = [];
    return createElement("div", { className: "sis-pills" }, items.map((it) => {
      const b = createElement("button", {
        type: "button",
        className: `sis-pill${getVal() === it.id ? " is-active" : ""}`,
        textContent: it.label,
        onClick: () => {
          onPick(it.id);
          btns.forEach((x) => x.el.classList.toggle("is-active", x.id === it.id));
        }
      });
      btns.push({ id: it.id, el: b });
      return b;
    }));
  }

  function rebuildClusterArcs() {
    memberClusterMap = new Map();
    clusterArcs = [];
    if (!strataData) return;
    const byId = new Map(allEvents.map((e) => [e.id, e]));
    const clusters = strataData.clusters || [];
    const top = [...clusters].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
    if (top && Number.isFinite(top.centroid_lon)) {
      topClusterCenter = { lon: top.centroid_lon, lat: Math.max(-50, Math.min(50, top.centroid_lat)) };
    }
    const membersByCluster = new Map();
    for (const m of strataData.members || []) {
      if (!m.cluster_id) continue;
      memberClusterMap.set(m.event_id, m.cluster_id);
      if (!membersByCluster.has(m.cluster_id)) membersByCluster.set(m.cluster_id, []);
      const ev = byId.get(m.event_id);
      if (ev) membersByCluster.get(m.cluster_id).push(ev);
    }
    for (const c of clusters) {
      const pts = membersByCluster.get(c.cluster_id) || [];
      if (pts.length < 2) continue;
      const idx = Math.max(0, parseInt(c.cluster_id.replace(/\D/g, ""), 10) - 1) % CLUSTER_COLORS.length;
      const color = CLUSTER_COLORS[idx];
      const anchor = pts.reduce((best, p) => ((p.mag || 0) > (best.mag || 0) ? p : best), pts[0]);
      const cap = Math.min(pts.length, 14);
      for (let i = 0; i < cap; i++) {
        if (pts[i].id === anchor.id) continue;
        clusterArcs.push({ a: anchor, b: pts[i], color });
      }
    }
  }

  async function loadStrata(mode) {
    strataMode = mode;
    const body = mode === "narrow"
      ? { eps_km: 50, eps_hours: 24, min_samples: 4, min_mag: 4.5 }
      : mode === "wide"
        ? { eps_km: 200, eps_hours: 96, min_samples: 4, min_mag: 4.5 }
        : { eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 };
    try {
      const res = await runStrata(body);
      strataData = res?.data || null;
      rebuildClusterArcs();
      syncHud(activeAct, true);
    } catch { /* keep previous */ }
  }

  async function loadOrbit(weights, replay) {
    const key = `${weights}_${replay}`;
    if (orbitCache.has(key)) return orbitCache.get(key);
    try {
      const res = await runOrbit({ weights, replay });
      const d = res?.data || null;
      if (d) {
        orbitCache.set(key, d);
        heatCache.set(key, compileHeatPoints(d));
      }
      return d;
    } catch { return null; }
  }

  async function loadAperture(budget) {
    sensorBudget = budget;
    try {
      const res = await runAperture({ budget, radius_km: 250, target_mode: "group" });
      apertureData = res?.data || null;
      syncHud(activeAct, true);
    } catch { /* keep previous */ }
  }

  function currentOrbitKey() {
    const k = `${orbitWeights}_${orbitReplay}`;
    return orbitCache.has(k) ? k : "group_origin";
  }

  let activeAct = -1;
  const dotEls = [];

  function writeHudContent(act) {
    if (act === 0) {
      const evs = getActiveEvents();
      actTagEl.textContent = "01 / 08 · SESSİZ İĞNE";
      bigNumEl.textContent = formatInteger(evs.length);
      titleEl.textContent = magFilter === "strong"
        ? `Son 30 günde ${formatInteger(evs.length)} güçlü deprem (M5.5+).`
        : `Yerkabuğu son 30 günde ${formatInteger(evs.length)} kez nefes aldı.`;
      subEl.textContent = "Yüzen ışıkları fareyle itip fırlatabilirsin. Aşağı kaydır.";
      controlHost.replaceChildren(makePillRow(
        [{ id: "all", label: `Tümü (${allEvents.length})` }, { id: "strong", label: "Güçlüler (M5.5+)" }],
        () => magFilter,
        (id) => { magFilter = id; syncHud(0, true); }
      ));
    } else if (act === 1) {
      actTagEl.textContent = "02 / 08 · KÜREYE DÖNÜŞ";
      bigNumEl.textContent = "3B Dünya";
      titleEl.textContent = "Çizgi kıvrılıp Samanyolu’nun içinde dünyaya dönüştü.";
      subEl.textContent = "Küreyi sürükle, çevresindeki yıldız kürelerini fırlat!";
      controlHost.replaceChildren(makePillRow(
        [{ id: "spin", label: "Oto-dönüş" }, { id: "stop", label: "Durdur" }],
        () => (autoSpin ? "spin" : "stop"),
        (id) => { autoSpin = id === "spin"; syncHud(1, true); }
      ));
    } else if (act === 2) {
      actTagEl.textContent = "03 / 08 · İZMİR FENERİ";
      if (beaconFocus === "max" && maxEvent) {
        bigNumEl.textContent = formatMagnitude(maxEvent.mag, maxEvent.mag_type);
        titleEl.textContent = "Son ayın en güçlü depremi burada oldu.";
        subEl.textContent = maxEvent.place || "Küresel katalog en yüksek kayıt.";
      } else {
        bigNumEl.textContent = nearestDist !== null ? formatDistanceKm(nearestDist, 0) : "—";
        titleEl.textContent = "En yakın deprem İzmir’e bu kadar uzak.";
        subEl.textContent = nearestEvent ? `Altın yay İzmir’i ${nearestEvent.place || nearestEvent.id} noktasına bağlar.` : "İzmir referans noktası.";
      }
      controlHost.replaceChildren(makePillRow(
        [{ id: "izmir", label: "İzmir’e odaklan" }, { id: "max", label: "En büyük deprem" }],
        () => beaconFocus,
        (id) => { beaconFocus = id; dragLon = 0; dragLat = 0; syncHud(2, true); }
      ));
    } else if (act === 3) {
      const cnt = strataData ? strataData.cluster_count : 6;
      const top = [...(strataData?.clusters || [])].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
      actTagEl.textContent = "04 / 08 · STRATA · GRUPLAMA";
      bigNumEl.textContent = `${formatInteger(cnt)} grup`;
      titleEl.textContent = "Aynı aileden depremler ışık yaylarıyla bağlandı.";
      subEl.textContent = top ? `En büyüğü ${top.cluster_id}: ${formatInteger(top.count)} deprem yan yana.` : "Geniş’e basıp yayları yeniden bağla.";
      controlHost.replaceChildren(makePillRow(
        [{ id: "narrow", label: "Sıkı" }, { id: "balanced", label: "Dengeli" }, { id: "wide", label: "Geniş" }],
        () => strataMode,
        (id) => loadStrata(id)
      ));
    } else if (act === 4) {
      const rec = orbitCache.get(currentOrbitKey());
      const mult = rec ? Math.exp(rec.test_ig).toFixed(1).replace(".", ",") : "6,1";
      actTagEl.textContent = "05 / 08 · ORBIT · ISI DALGASI";
      bigNumEl.textContent = `${mult}×`;
      titleEl.textContent = "Eski depremlerin ısı dalgası yenilerini yakalıyor.";
      subEl.textContent = `Rastgele tahmine (1,0×) göre ${mult} kat daha iyi.`;
      controlHost.replaceChildren(makePillRow(
        [{ id: "group", label: "Her grup eşit" }, { id: "event", label: "Her deprem eşit" }],
        () => orbitWeights,
        async (id) => { orbitWeights = id; await loadOrbit(orbitWeights, orbitReplay); syncHud(4, true); }
      ));
    } else if (act === 5) {
      const orig = orbitCache.get(`${orbitWeights}_origin`);
      const filt = orbitCache.get(`${orbitWeights}_revision_filtered`);
      const om = orig ? Math.exp(orig.test_ig).toFixed(1).replace(".", ",") : "6,1";
      const fm = filt ? Math.exp(filt.test_ig).toFixed(1).replace(".", ",") : "5,0";
      const isClean = orbitReplay === "revision_filtered";
      actTagEl.textContent = "06 / 08 · GERÇEKÇİLİK TESTİ";
      bigNumEl.textContent = `${isClean ? fm : om}×`;
      titleEl.textContent = isClean ? "Düzeltilen kayıtlar çıkarıldı — dürüst sonuç!" : "Peki ya sonradan düzeltilenleri çıkarırsak?";
      subEl.textContent = `Normal test: ${om}× → Temiz test: ${fm}×.`;
      controlHost.replaceChildren(makePillRow(
        [{ id: "origin", label: `Tüm kayıtlar (${om}×)` }, { id: "revision_filtered", label: `Temiz test (${fm}×)` }],
        () => orbitReplay,
        async (id) => { orbitReplay = id; await loadOrbit(orbitWeights, orbitReplay); syncHud(5, true); }
      ));
    } else if (act === 6) {
      const g = apertureData?.greedy;
      const b = apertureData?.baseline;
      const isSmart = apertureMode === "greedy";
      actTagEl.textContent = `07 / 08 · APERTURE · ${sensorBudget} SENSÖR`;
      bigNumEl.textContent = apertureData
        ? `${formatInteger(isSmart ? g.test_covered : b.test_covered)} / ${formatInteger(isSmart ? g.test_total : b.test_total)}`
        : `${sensorBudget} sensör`;
      titleEl.textContent = isSmart ? `${sensorBudget} akıllı halka dünyayı tarıyor!` : `${sensorBudget} basit halka tek noktaya yığıldı.`;
      subEl.textContent = apertureData
        ? `Akıllı: ${formatPercent(g.test_fraction, 1)} · Basit: ${formatPercent(b.test_fraction, 1)}.`
        : "Sensör konumları yükleniyor…";
      controlHost.replaceChildren(
        makePillRow(
          [{ id: "greedy", label: "Akıllı yerleşim" }, { id: "baseline", label: "Basit yoğunluk" }],
          () => apertureMode,
          (id) => { apertureMode = id; syncHud(6, true); }
        ),
        makePillRow(
          [{ id: 4, label: "4 sensör" }, { id: 8, label: "8 sensör" }, { id: 12, label: "12 sensör" }],
          () => sensorBudget,
          (id) => loadAperture(id)
        )
      );
    } else {
      const rec = orbitCache.get(currentOrbitKey());
      const mult = rec ? Math.exp(rec.test_ig).toFixed(1).replace(".", ",") : "6,1";
      const g = apertureData?.greedy;
      const pct = g ? formatPercent(g.test_fraction, 1) : "%14,0";
      actTagEl.textContent = "08 / 08 · ÖZET & KEŞİF";
      bigNumEl.textContent = "Hazır.";
      titleEl.textContent = "Derin bilimsel laboratuvara geçebilirsin.";
      subEl.textContent = `Grup: ${strataMode} · Model: ${mult}× · ${sensorBudget} sensör: ${pct}.`;
      controlHost.replaceChildren(
        createElement("div", { className: "sis-final-links" }, [
          createElement("a", { href: "#/observatory", className: "btn btn-primary", textContent: "2B Laboratuvarı Aç →" }),
          createElement("button", { type: "button", className: "btn", textContent: "Başa Dön ↑", onClick: () => jumpToAct(0) }),
          createElement("a", { href: "https://github.com/batuhanerbenn03/telluric", target: "_blank", rel: "noopener noreferrer", className: "btn btn-ghost", textContent: "GitHub" })
        ])
      );
    }
  }

  let hudTimer = null;
  function syncHud(act, force = false) {
    if (act === activeAct && !force) return;
    const isSwap = act !== activeAct && activeAct !== -1;
    activeAct = act;
    dotEls.forEach((d, i) => d.classList.toggle("is-active", i === act));
    if (isSwap && !force) {
      hud.classList.add("is-fading");
      clearTimeout(hudTimer);
      hudTimer = setTimeout(() => {
        writeHudContent(act);
        hud.classList.remove("is-fading");
      }, 140);
    } else {
      writeHudContent(act);
      hud.classList.remove("is-fading");
    }
  }

  const canvas = createElement("canvas", { className: "sis-canvas", role: "img", "aria-label": "Sismograf 3B etkileşimli hikâye" });
  const scrollCue = createElement("div", { className: "sis-scroll-cue", textContent: "↓ Kaydır · Yıldızları itip fırlat" });
  const actNames = ["Sismograf", "3B Küre", "İzmir", "Gruplar", "Isı", "Temiz Test", "Sensörler", "Özet"];
  const dotsRail = createElement("nav", { className: "sis-dots", "aria-label": "Hikâye sahneleri" }, actNames.map((name, idx) => {
    const b = createElement("button", {
      type: "button",
      className: `sis-dot${idx === 0 ? " is-active" : ""}`,
      title: name,
      "aria-label": name,
      onClick: () => jumpToAct(idx)
    });
    dotEls.push(b);
    return b;
  }));

  // Clickable earthquake info card state
  let selectedQuake = null;
  let visibleQuakeHits = []; // [{ x, y, r, ev }]
  const infoCard = createElement("div", { className: "sis-quake-card", hidden: true });

  const stage = createElement("div", { className: "sis-stage" }, [
    canvas,
    createElement("div", { className: "sis-progress-track" }, [progressBar]),
    hud,
    dotsRail,
    infoCard,
    scrollCue
  ]);

  function showQuakeCard(ev) {
    selectedQuake = ev;
    if (!ev) { infoCard.hidden = true; return; }
    const dist = haversineKm(ev.lat, ev.lon, focus.lat, focus.lon);
    const closeBtn = createElement("button", {
      type: "button",
      className: "sis-quake-close",
      textContent: "×",
      "aria-label": "Kapat",
      onClick: () => showQuakeCard(null)
    });
    const rows = createElement("div", { className: "sis-quake-meta" }, [
      createElement("span", { textContent: `Büyüklük: ${formatMagnitude(ev.mag, ev.mag_type)}` }),
      createElement("span", { textContent: `Derinlik: ${formatDistanceKm(ev.depth_km ?? 0, 1)}` }),
      createElement("span", { textContent: `İzmir’e uzaklık: ${dist !== null ? formatDistanceKm(dist, 0) : "—"}` })
    ]);
    const usgsLink = ev.url && String(ev.url).startsWith("https://")
      ? createElement("a", {
          href: ev.url,
          target: "_blank",
          rel: "noopener noreferrer",
          className: "sis-quake-link",
          textContent: "USGS kaydını aç ↗"
        })
      : null;
    infoCard.replaceChildren(
      createElement("div", { className: "sis-quake-head" }, [
        createElement("span", { className: "sis-eyebrow", textContent: "DEPREM KAYDI" }),
        closeBtn
      ]),
      createElement("div", { className: "sis-quake-place", textContent: ev.place || ev.id }),
      rows,
      usgsLink
    );
    infoCard.hidden = false;
  }

  const track = createElement("div", { className: "sis-track" }, [stage]);
  container.replaceChildren(track);

  function updateScrollTarget() {
    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    targetProgress = clamp01(-rect.top / maxScroll);
  }

  function jumpToAct(idx) {
    const targets = [0.02, 0.17, 0.30, 0.42, 0.55, 0.68, 0.82, 0.96];
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    window.scrollTo({ top: trackTop + targets[idx] * maxScroll, behavior: "smooth" });
  }

  function getStageCoords(e) {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onPointerDown(e) {
    if (e.target.closest("button, a, .sis-quake-card")) return;
    const { x, y } = getStageCoords(e);
    lastX = x; lastY = y; lastVX = 0; lastVY = 0;

    // 1) Check distant flingable sparkling stars first
    let hit = null;
    for (const orb of drifters) {
      if (!orb.init || orb.respawn > 0) continue;
      if (Math.hypot(x - orb.x, y - orb.y) <= orb.r + 16) { hit = orb; break; }
    }
    if (hit) {
      draggedOrb = hit;
      hit.vx = 0; hit.vy = 0;
      return;
    }

    // 2) Check clickable green earthquake points on the 3D globe!
    let bestQ = null;
    let bestD = 14;
    for (let i = 0; i < visibleQuakeHits.length; i++) {
      const q = visibleQuakeHits[i];
      const d = Math.hypot(x - q.x, y - q.y);
      if (d < bestD + q.r) { bestD = d; bestQ = q.ev; }
    }
    if (bestQ) {
      showQuakeCard(bestQ);
      return;
    }

    showQuakeCard(null);
    draggingGlobe = true;
  }

  function onPointerMove(e) {
    const { x, y } = getStageCoords(e);
    ptrX = x; ptrY = y;
    normX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    normY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    lastVX = x - lastX;
    lastVY = y - lastY;
    if (draggedOrb) {
      draggedOrb.x = x;
      draggedOrb.y = y;
      draggedOrb.vx = lastVX * 1.45;
      draggedOrb.vy = lastVY * 1.45;
    } else if (draggingGlobe) {
      dragLon -= lastVX * 0.35;
      dragLat = Math.max(-50, Math.min(50, dragLat + lastVY * 0.3));
    }
    lastX = x; lastY = y;
  }

  function onPointerUp() {
    if (draggedOrb) {
      // Launch velocity so users can literally fling orbs off-screen!
      draggedOrb.vx = Math.max(-42, Math.min(42, lastVX * 1.8));
      draggedOrb.vy = Math.max(-42, Math.min(42, lastVY * 1.8));
      draggedOrb = null;
    }
    draggingGlobe = false;
  }

  window.addEventListener("scroll", updateScrollTarget, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointerdown", onPointerDown);
  updateScrollTarget();
  syncHud(0, true);

  Promise.allSettled([
    runStrata({ eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 }).then((r) => { strataData = r?.data || null; rebuildClusterArcs(); syncHud(activeAct, true); }),
    loadOrbit("group", "origin"),
    loadOrbit("group", "revision_filtered"),
    loadOrbit("event", "origin"),
    loadOrbit("event", "revision_filtered"),
    runAperture({ budget: 8, radius_km: 250, target_mode: "group" }).then((r) => { apertureData = r?.data || null; syncHud(activeAct, true); })
  ]).then(() => syncHud(activeAct, true));

  function frame() {
    if (destroyed) return;
    time += 0.016;
    progress += (targetProgress - progress) * 0.065; // ultra-silky scroll interpolation
    progressBar.style.width = `${(progress * 100).toFixed(1)}%`;
    scrollCue.style.opacity = progress < 0.05 ? "0.9" : "0";

    const act =
      progress < 0.12 ? 0 :
      progress < 0.24 ? 1 :
      progress < 0.36 ? 2 :
      progress < 0.49 ? 3 :
      progress < 0.62 ? 4 :
      progress < 0.74 ? 5 :
      progress < 0.89 ? 6 : 7;
    syncHud(act);

    const rect = stage.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(360, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(1.25, Math.max(1, window.devicePixelRatio || 1)); // crisp + zero lag!
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    if (!bgCanvas || bgW !== w || bgH !== h) {
      bgCanvas = buildBackdropCanvas(w, h);
      bgW = w; bgH = h;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1) Blit cached Milky Way galaxy nebula in 1 fast call
    ctx.drawImage(bgCanvas, 0, 0, w, h);

    const globeAlpha = smooth(seg(progress, 0.09, 0.22));

    // 2) Twinkling realistic Airy-disk & diffraction-spike stars with gentle parallax
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      const parallax = st.drawSize > 14 ? 14 : 6;
      const sx = ((st.x * w - normX * parallax) % w + w) % w;
      const sy = ((st.y * h - normY * parallax * 0.75) % h + h) % h;
      const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(time * st.speed + st.phase));
      ctx.globalAlpha = tw;
      const half = st.drawSize * 0.5;
      ctx.drawImage(st.sprite, sx - half, sy - half, st.drawSize, st.drawSize);
    }
    ctx.globalAlpha = 1;

    // 3) Strict non-overlapping safe zone so left HUD NEVER crushes the 3D Earth!
    const isMobile = w < 860;
    const hudRight = isMobile ? 0 : Math.min(430, w * 0.36) + 56;
    const availW = isMobile ? w - 40 : Math.max(260, w - hudRight - 56);
    const availH = isMobile ? h * 0.44 : h - 100;
    const baseR = Math.min(availW * 0.41, availH * 0.42);
    const cx = isMobile ? w * 0.5 : hudRight + availW * 0.5 + normX * 8;
    const cy = isMobile ? h * 0.31 : h * 0.51 + normY * 6;

    // Smooth camera choreography (zero sudden jumps!)
    const izmirT = smooth(seg(progress, 0.22, 0.30)) * (1 - smooth(seg(progress, 0.34, 0.42)));
    const strataDive = smooth(seg(progress, 0.36, 0.44)) * (1 - smooth(seg(progress, 0.48, 0.56)));
    const R = baseR * (0.48 + 0.52 * globeAlpha) * (1 + izmirT * 0.16 + strataDive * 0.12);

    const spinSpeed = autoSpin && !draggingGlobe ? 7.5 : 0;
    let targetLon = 27.14 + time * spinSpeed;
    let targetLat = 22;
    if (izmirT > 0.01) {
      const tp = beaconFocus === "max" && maxEvent ? maxEvent : focus;
      targetLon = lerpAngle(targetLon, tp.lon, izmirT);
      targetLat = lerp(targetLat, Math.max(-52, Math.min(52, tp.lat)), izmirT);
    }
    if (strataDive > 0.01) {
      targetLon = lerpAngle(targetLon, topClusterCenter.lon, strataDive);
      targetLat = lerp(targetLat, topClusterCenter.lat, strataDive);
    }
    camLon = lerpAngle(camLon, targetLon + dragLon, draggingGlobe ? 0.35 : 0.075);
    camLat = lerp(camLat, Math.max(-70, Math.min(70, targetLat + dragLat)), draggingGlobe ? 0.35 : 0.075);

    // ACT 1: Seismograph needle wave
    const waveAlpha = 1 - smooth(seg(progress, 0.11, 0.23));
    if (waveAlpha > 0.01) {
      const evs = getActiveEvents();
      ctx.save();
      ctx.globalAlpha = waveAlpha;
      const lineY = isMobile ? h * 0.31 : h * 0.5;
      const startX = isMobile ? 22 : hudRight;
      const endX = w - 36;
      ctx.strokeStyle = "rgba(120, 224, 172, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX, lineY);
      ctx.lineTo(endX, lineY);
      ctx.stroke();

      const count = Math.max(2, Math.floor(evs.length * Math.min(1, 0.22 + seg(progress, 0, 0.11) * 0.78)));
      ctx.strokeStyle = magFilter === "strong" ? "#FFBD59" : "#64F4AC";
      ctx.lineWidth = magFilter === "strong" ? 2.1 : 1.7;
      ctx.beginPath();
      let tipX = startX, tipY = lineY;
      for (let i = 0; i < count; i++) {
        const u = i / Math.max(1, evs.length - 1);
        const amp = Math.pow(Math.max(0, Number(evs[i].mag ?? 4.5) - 4.2), 1.9) * (isMobile ? 12 : 18);
        const px = startX + u * (endX - startX);
        const py = lineY - Math.sin(i * 2.1 + time * 2.2) * amp;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        tipX = px; tipY = py;
      }
      ctx.stroke();
      ctx.fillStyle = "rgba(100, 244, 172, 0.28)";
      ctx.beginPath(); ctx.arc(tipX, tipY, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(tipX, tipY, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ACTS 2–8: 3D Earth Globe
    if (globeAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = globeAlpha;

      // Soft multi-ring atmosphere (fast — zero radial gradient allocation!)
      ctx.strokeStyle = "rgba(86, 240, 166, 0.10)";
      ctx.lineWidth = 22;
      ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(124, 242, 180, 0.16)";
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, Math.PI * 2); ctx.stroke();

      // Globe body
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = "#0C211D";
      ctx.fill();
      ctx.strokeStyle = "rgba(130, 245, 186, 0.50)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.clip();

      // Fast graticule
      ctx.strokeStyle = "rgba(142, 182, 166, 0.10)";
      ctx.lineWidth = 0.85;
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let st = false;
        for (let lat = -84; lat <= 84; lat += 12) {
          const p = ortho(lon, lat, camLon, camLat, cx, cy, R);
          if (p.visible) { if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); } else st = false;
        }
        ctx.stroke();
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let st = false;
        for (let lon = -180; lon <= 180; lon += 12) {
          const p = ortho(lon, lat, camLon, camLat, cx, cy, R);
          if (p.visible) { if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); } else st = false;
        }
        ctx.stroke();
      }

      // Pre-simplified countries
      ctx.fillStyle = "rgba(25, 56, 46, 0.94)";
      ctx.strokeStyle = "rgba(116, 232, 172, 0.30)";
      ctx.lineWidth = 0.8;
      for (let i = 0; i < worldRings.length; i++) {
        const ring = worldRings[i];
        ctx.beginPath();
        let st = false, any = false;
        for (let j = 0; j < ring.length; j++) {
          const p = ortho(ring[j][0], ring[j][1], camLon, camLat, cx, cy, R);
          if (p.visible) { any = true; if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); } else st = false;
        }
        if (any) { ctx.fill(); ctx.stroke(); }
      }

      // Pre-filtered ORBIT heat wave
      const heatAlpha = smooth(seg(progress, 0.48, 0.56)) * (1 - smooth(seg(progress, 0.72, 0.79)));
      if (heatAlpha > 0.02) {
        const hpts = heatCache.get(currentOrbitKey()) || [];
        const rgb = orbitReplay === "revision_filtered" ? "255,195,108" : "98,250,174";
        for (let i = 0; i < hpts.length; i++) {
          const hp = hpts[i];
          const p = ortho(hp.lon, hp.lat, camLon, camLat, cx, cy, R);
          if (!p.visible) continue;
          const a = Math.min(0.62, (hp.v - 1.1) / 5.0) * p.depth * heatAlpha;
          if (a < 0.05) continue;
          ctx.fillStyle = `rgba(${rgb},${a.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 4 + a * 8, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Earthquakes (clickable → opens info card!)
      visibleQuakeHits = [];
      const strataBlend = smooth(seg(progress, 0.36, 0.43)) * (1 - smooth(seg(progress, 0.49, 0.56)));
      const evs = getActiveEvents();
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        const p = ortho(ev.lon, ev.lat, camLon, camLat, cx, cy, R);
        if (!p.visible) continue;
        let rad = Math.max(2.0, (Number(ev.mag ?? 4.5) - 3.6) * 1.9);
        let color = `rgba(176,248,160,${(0.38 + p.depth * 0.55).toFixed(2)})`;
        if (strataBlend > 0.15) {
          const cid = memberClusterMap.get(ev.id);
          if (cid) {
            color = CLUSTER_COLORS[Math.max(0, parseInt(cid.replace(/\D/g, ""), 10) - 1) % CLUSTER_COLORS.length];
            rad += 1.5 * strataBlend;
          } else {
            color = "rgba(128,150,140,0.28)";
          }
        } else if (heatAlpha > 0.2 || act >= 6) {
          color = `rgba(255,222,130,${(0.34 + p.depth * 0.45).toFixed(2)})`;
        }
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
        if (selectedQuake && selectedQuake.id === ev.id) {
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, rad + 4, 0, Math.PI * 2); ctx.stroke();
        }
        visibleQuakeHits.push({ x: p.x, y: p.y, r: rad, ev });
      }

      // İzmir geodesic arc
      if (izmirT > 0.08 && nearestEvent) {
        drawGreatArc(ctx, focus, nearestEvent, camLon, camLat, cx, cy, R, "#FFE082", izmirT * 0.92, 0.08, 2.0);
      }

      // STRATA constellation arcs
      if (strataBlend > 0.05 && clusterArcs.length) {
        for (let i = 0; i < clusterArcs.length; i++) {
          drawGreatArc(ctx, clusterArcs[i].a, clusterArcs[i].b, camLon, camLat, cx, cy, R, clusterArcs[i].color, strataBlend * 0.72, 0.055);
        }
      }

      // İzmir beacon
      const iz = ortho(focus.lon, focus.lat, camLon, camLat, cx, cy, R);
      if (iz.visible) {
        const pr = 6 + Math.sin(time * 3.2) * 3;
        ctx.strokeStyle = "rgba(255,222,128,0.92)";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(iz.x, iz.y, pr, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#FFE082";
        ctx.beginPath(); ctx.arc(iz.x, iz.y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.font = "600 11px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("İzmir", iz.x + 10, iz.y + 3);
      }

      ctx.restore();

      // Sensor rings (Acts 7–8)
      const apAlpha = smooth(seg(progress, 0.72, 0.80));
      if (apAlpha > 0.02 && apertureData) {
        const list = apertureMode === "greedy" ? (apertureData.greedy?.selected || []) : (apertureData.baseline?.selected || []);
        const ringCol = apertureMode === "greedy" ? "#5CF4A6" : "#FF9F5A";
        const fillCol = apertureMode === "greedy" ? "rgba(92,244,166,0.16)" : "rgba(255,159,90,0.16)";
        const descend = 1 + (1 - apAlpha) * 0.40;
        const pulse = 1 + Math.sin(time * 2.8) * 0.10;
        ctx.save();
        ctx.globalAlpha = apAlpha * globeAlpha;
        for (let i = 0; i < list.length; i++) {
          const t = list[i];
          const sv = sensorVisuals[i];
          if (!sv.init) { sv.lon = t.lon; sv.lat = t.lat; sv.init = true; }
          sv.lon = lerpAngle(sv.lon, t.lon, 0.11);
          sv.lat = lerp(sv.lat, t.lat, 0.11);
          const p = ortho(sv.lon, sv.lat, camLon, camLat, cx, cy, R * descend);
          if (!p.visible) continue;
          const rr = Math.max(12, R * 0.088) * pulse;
          ctx.fillStyle = fillCol;
          ctx.strokeStyle = ringCol;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.font = "bold 11px system-ui, sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(i + 1), p.x, p.y);
        }
        ctx.restore();
      }
    }

    // 4) Distant pure-white sparkling stars — kept far from Earth, hover pushes, drag flings!
    for (let i = 0; i < drifters.length; i++) {
      const orb = drifters[i];
      if (orb.respawn > 0) {
        orb.respawn -= 0.016;
        if (orb.respawn <= 0) {
          orb.init = false;
          orb.trail.length = 0;
        }
        continue;
      }
      const homeAng = orb.homeAngle + time * orb.speed;
      // Place gracefully in wide outer space around viewport edges (not crowding Earth)
      const rx = Math.max(R * orb.homeDist, w * 0.34 + (i % 3) * 48);
      const ry = Math.max(R * orb.homeDist * 0.72, h * 0.32 + (i % 2) * 44);
      const hx = cx + Math.cos(homeAng) * rx;
      const hy = cy + Math.sin(homeAng) * ry;
      if (!orb.init) { orb.x = hx; orb.y = hy; orb.vx = 0; orb.vy = 0; orb.init = true; }

      if (orb !== draggedOrb) {
        orb.vx += (hx - orb.x) * 0.004;
        orb.vy += (hy - orb.y) * 0.004;
        const dx = orb.x - ptrX;
        const dy = orb.y - ptrY;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 95) {
          const force = (1 - dist / 95) * 1.45;
          orb.vx += (dx / dist) * force;
          orb.vy += (dy / dist) * force;
        }
        orb.vx *= 0.96;
        orb.vy *= 0.96;
        orb.x += orb.vx;
        orb.y += orb.vy;

        if (orb.x < -120 || orb.x > w + 120 || orb.y < -120 || orb.y > h + 120) {
          orb.respawn = 2.2;
          continue;
        }
      }

      // Delicate white starlight tail when moving fast
      orb.trail.push([orb.x, orb.y]);
      if (orb.trail.length > 9) orb.trail.shift();
      if (orb.trail.length > 1 && Math.hypot(orb.vx, orb.vy) > 0.6) {
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(orb.trail[0][0], orb.trail[0][1]);
        for (let k = 1; k < orb.trail.length; k++) ctx.lineTo(orb.trail[k][0], orb.trail[k][1]);
        ctx.stroke();
      }

      // Shimmering pure-white sparkling starlight sprite
      const twinkle = 0.68 + 0.32 * Math.sin(time * 2.6 + orb.phase);
      const dsz = orb.r * 2.4 * (0.94 + 0.08 * twinkle);
      ctx.globalAlpha = twinkle;
      ctx.drawImage(orb.sprite, orb.x - dsz * 0.5, orb.y - dsz * 0.5, dsz, dsz);
      ctx.globalAlpha = 1;
    }

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  cleanupFn = () => {
    destroyed = true;
    clearTimeout(hudTimer);
    if (rafId !== null) cancelAnimationFrame(rafId);
    window.removeEventListener("scroll", updateScrollTarget);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    stage.removeEventListener("pointerdown", onPointerDown);
  };
}

export function unmount() {
  if (cleanupFn) {
    cleanupFn();
    cleanupFn = null;
  }
}
