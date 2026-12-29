/**
 * TELLURIC — Interactive 3D Globe + Honest Live-USGS Scientific Explorer
 * - Live USGS M4.5+ monthly feed (with verified snapshot fallback)
 * - Smooth animated 3D Earth Globe (fly-to zoom on ANY city or cluster group!)
 * - Clear crimson (newest) -> orange -> pale white (oldest) earthquake age scale
 * - STRATA explains exact grouping rules (120 km, 48h, >=4 quakes) & lists clickable groups
 * - ORBIT renders live 3D glowing density layer with unmistakable green/amber switch + comparison bar
 * - APERTURE honestly explains WHY limited-budget optimization exists (not replacing gov agencies!)
 * - Wave Travel Time explains first signal vs actual shaking in plain everyday Turkish
 */

const USGS_LIVE_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson";
const DEG = Math.PI / 180;

const WORLD_CITIES = [
  { id: "istanbul", name: "İstanbul", lat: 41.0082, lon: 28.9784, tz: "Europe/Istanbul" },
  { id: "izmir", name: "İzmir", lat: 38.4237, lon: 27.1428, tz: "Europe/Istanbul" },
  { id: "athens", name: "Atina", lat: 37.9838, lon: 23.7275, tz: "Europe/Athens" },
  { id: "london", name: "Londra", lat: 51.5074, lon: -0.1278, tz: "Europe/London" },
  { id: "ny", name: "New York", lat: 40.7128, lon: -74.0060, tz: "America/New_York" },
  { id: "sf", name: "San Francisco", lat: 37.7749, lon: -122.4194, tz: "America/Los_Angeles" },
  { id: "mexico", name: "Meksiko", lat: 19.4326, lon: -99.1332, tz: "America/Mexico_City" },
  { id: "santiago", name: "Santiago", lat: -33.4489, lon: -70.6693, tz: "America/Santiago" },
  { id: "delhi", name: "Yeni Delhi", lat: 28.6139, lon: 77.2090, tz: "Asia/Kolkata" },
  { id: "jakarta", name: "Cakarta", lat: -6.2088, lon: 106.8456, tz: "Asia/Jakarta" },
  { id: "tokyo", name: "Tokyo", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
  { id: "sydney", name: "Sidney", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney" }
];

const GROUP_COLORS = ["#7ce09b", "#6fd3cc", "#f5c26b", "#ff8e9e", "#b9a6ff", "#87d6ff"];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0, r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
  const diff = ((b - a + 540) % 360) - 180;
  return a + diff * t;
}

function ortho(lonDeg, latDeg, cLon, cLat, cx, cy, R) {
  const lam = lonDeg * DEG, phi = latDeg * DEG, lam0 = cLon * DEG, phi0 = cLat * DEG;
  const dLam = lam - lam0;
  const cosC = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLam);
  return {
    x: cx + R * Math.cos(phi) * Math.sin(dLam),
    y: cy - R * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLam)),
    visible: cosC >= 0,
    depth: cosC
  };
}

function ageColor(u) {
  const t = Math.max(0, Math.min(1, u));
  if (t > 0.5) {
    const k = (t - 0.5) * 2;
    return `rgb(255,${Math.round(138 - 79 * k)},${Math.round(76 - 17 * k)})`;
  }
  const k = t * 2;
  return `rgb(${Math.round(242 + 13 * k)},${Math.round(245 - 107 * k)},${Math.round(243 - 167 * k)})`;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const ch of [].concat(children)) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.appendChild(typeof ch === "string" ? document.createTextNode(ch) : ch);
  }
  return node;
}

function fmtNum(n) { return new Intl.NumberFormat("tr-TR").format(Math.round(n)); }
function fmtMag(m) { return Number(m ?? 0).toFixed(1).replace(".", ","); }
function localTime(tz) {
  try { return new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date()); }
  catch { return ""; }
}
function fmtDateShort(ms) {
  if (!ms) return "";
  try { return new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(ms)); }
  catch { return ""; }
}

function compileWorldRings(worldMap) {
  const out = [];
  for (const feat of worldMap?.features || []) {
    const g = feat?.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 3) continue;
      const stride = ring.length > 36 ? 2 : 1;
      const pts = [];
      for (let i = 0; i < ring.length; i += stride) pts.push([ring[i][0], ring[i][1]]);
      if (pts.length >= 3) out.push(pts);
    }
  }
  return out;
}

function computeClusters(events, epsKm = 120, epsHours = 48, minSamples = 4) {
  const sorted = [...events].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  const epsMs = epsHours * 3600 * 1000;
  const n = sorted.length;
  const adj = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    adj[i].push(i);
    for (let j = i + 1; j < n; j++) {
      if ((sorted[j].time_ms || 0) - (sorted[i].time_ms || 0) > epsMs) break;
      if (haversineKm(sorted[i].lat, sorted[i].lon, sorted[j].lat, sorted[j].lon) <= epsKm) {
        adj[i].push(j); adj[j].push(i);
      }
    }
  }
  const labels = new Int32Array(n).fill(-1);
  let cid = 0;
  const groups = [];
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1 || adj[i].length < minSamples) continue;
    cid++;
    const q = [i]; labels[i] = cid;
    for (let k = 0; k < q.length; k++) {
      const cur = q[k];
      if (adj[cur].length < minSamples) continue;
      for (const nb of adj[cur]) if (labels[nb] === -1) { labels[nb] = cid; q.push(nb); }
    }
    const members = q.map((idx) => sorted[idx]);
    const top = members.reduce((b, e) => ((e.mag ?? 0) > (b.mag ?? 0) ? e : b), members[0]);
    const avgLat = members.reduce((s, e) => s + e.lat, 0) / members.length;
    const avgLon = members.reduce((s, e) => s + e.lon, 0) / members.length;
    groups.push({ id: cid, count: members.length, maxMag: top.mag, place: top.place, lat: avgLat, lon: avgLon });
  }
  const byId = new Map();
  for (let i = 0; i < n; i++) if (labels[i] !== -1) byId.set(sorted[i].id, labels[i]);
  return { byId, groups: groups.sort((a, b) => b.count - a.count), count: cid };
}

function solveCoverage(events, budget, radiusKm = 300) {
  if (!events.length) return { greedy: [], greedyHit: 0, baseline: [], baselineHit: 0, testTotal: 0 };
  const sorted = [...events].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  const split = Math.floor(sorted.length * 0.85);
  const train = sorted.slice(0, split);
  const test = sorted.slice(split);

  const uncovered = new Set(train.map((_, i) => i));
  const greedy = [];
  const used = new Set();
  for (let k = 0; k < budget; k++) {
    let bestIdx = -1, bestGain = -1;
    for (let i = 0; i < train.length; i++) {
      if (used.has(i)) continue;
      let gain = 0;
      const cand = train[i];
      for (const ui of uncovered) {
        if (haversineKm(cand.lat, cand.lon, train[ui].lat, train[ui].lon) <= radiusKm) gain++;
      }
      if (gain > bestGain) { bestGain = gain; bestIdx = i; }
    }
    if (bestIdx === -1) break;
    used.add(bestIdx);
    const chosen = train[bestIdx];
    greedy.push(chosen);
    for (const ui of Array.from(uncovered)) {
      if (haversineKm(chosen.lat, chosen.lon, train[ui].lat, train[ui].lon) <= radiusKm) uncovered.delete(ui);
    }
  }

  const scored = train.map((ev) => {
    let cnt = 0;
    for (let j = 0; j < train.length; j++) if (haversineKm(ev.lat, ev.lon, train[j].lat, train[j].lon) <= radiusKm) cnt++;
    return { ev, cnt };
  }).sort((a, b) => b.cnt - a.cnt);
  const baseline = scored.slice(0, budget).map((x) => x.ev);

  const hits = (pins) => test.filter((te) => pins.some((p) => haversineKm(te.lat, te.lon, p.lat, p.lon) <= radiusKm)).length;
  return { greedy, greedyHit: hits(greedy), baseline, baselineHit: hits(baseline), testTotal: test.length };
}

/** Shared silky 3D Rotating Earth Globe controller (fly-to city/group, drag, click events) */
let activeGlobeStop = null;
function stopActiveGlobe() {
  if (activeGlobeStop) { activeGlobeStop(); activeGlobeStop = null; }
}

function mountGlobe(canvas, opts) {
  stopActiveGlobe();
  let cLon = opts.initialLon ?? 28;
  let cLat = opts.initialLat ?? 24;
  let tLon = cLon;
  let tLat = cLat;
  let zoom = opts.initialZoom ?? 1.0;
  let tZoom = zoom;
  let autoSpin = opts.autoSpin !== false;
  let dragging = false;
  let moved = false;
  let lastX = 0, lastY = 0;
  let rafId = null;
  let destroyed = false;
  let hitEvents = [];
  let hitCities = [];

  function onDown(e) {
    dragging = true; moved = false;
    lastX = e.clientX; lastY = e.clientY;
  }
  function onMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    lastX = e.clientX; lastY = e.clientY;
    autoSpin = false;
    tLon -= dx * 0.4;
    tLat = Math.max(-72, Math.min(72, tLat + dy * 0.4));
  }
  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    if (!moved && opts.onClick) {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * canvas.width;
      const y = ((e.clientY - r.top) / r.height) * canvas.height;
      opts.onClick(x, y, hitEvents, hitCities);
    }
  }

  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);

  function frame() {
    if (destroyed) return;
    if (autoSpin && !dragging) tLon += 0.12;
    cLon = lerpAngle(cLon, tLon, dragging ? 0.45 : 0.08);
    cLat = lerp(cLat, tLat, dragging ? 0.45 : 0.08);
    zoom = lerp(zoom, tZoom, 0.08);

    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#0b1210";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.43 * zoom;

    // Atmosphere ring
    ctx.strokeStyle = "rgba(124,224,155,0.12)";
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(cx, cy, R + 5, 0, Math.PI * 2); ctx.stroke();

    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = "#0f1e1a"; ctx.fill();
    ctx.strokeStyle = "rgba(124,224,155,0.45)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.clip();

    // Subtle graticule
    ctx.strokeStyle = "rgba(150,185,170,0.09)"; ctx.lineWidth = 1;
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath(); let st = false;
      for (let lat = -84; lat <= 84; lat += 12) {
        const p = ortho(lon, lat, cLon, cLat, cx, cy, R);
        if (p.visible) { if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); } else st = false;
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath(); let st = false;
      for (let lon = -180; lon <= 180; lon += 12) {
        const p = ortho(lon, lat, cLon, cLat, cx, cy, R);
        if (p.visible) { if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); } else st = false;
      }
      ctx.stroke();
    }

    // Countries
    ctx.fillStyle = "#1d332c";
    ctx.strokeStyle = "rgba(124,224,155,0.28)";
    ctx.lineWidth = 0.85;
    for (const ring of data.worldRings) {
      ctx.beginPath(); let st = false, any = false;
      for (let i = 0; i < ring.length; i++) {
        const p = ortho(ring[i][0], ring[i][1], cLon, cLat, cx, cy, R);
        if (p.visible) { any = true; if (!st) { ctx.moveTo(p.x, p.y); st = true; } else ctx.lineTo(p.x, p.y); } else st = false;
      }
      if (any) { ctx.fill(); ctx.stroke(); }
    }

    const res = opts.drawOverlay(ctx, { cLon, cLat, cx, cy, R });
    hitEvents = res?.hitEvents || [];
    hitCities = res?.hitCities || [];

    ctx.restore();
    rafId = requestAnimationFrame(frame);
  }
  rafId = requestAnimationFrame(frame);

  const api = {
    flyTo(lon, lat, z = 1.75) { autoSpin = false; tLon = lon; tLat = Math.max(-68, Math.min(68, lat)); tZoom = z; },
    resetWorld() { autoSpin = true; tLat = 22; tZoom = 1.0; },
    toggleSpin() { autoSpin = !autoSpin; return autoSpin; },
    destroy() {
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
  };
  activeGlobeStop = () => api.destroy();
  return api;
}

const data = {
  events: [],
  feedSource: "Yükleniyor…",
  feedUpdatedMs: null,
  worldRings: [],
  orbitOrigin: null,
  orbitFiltered: null
};

const state = {
  tab: "harita",
  mapMode: "age",
  activeCityId: "istanbul",
  selectedEvent: null,
  orbitMode: "origin",
  sensorMode: "smart",
  sensorBudget: 8,
  waveEventId: null,
  waveCityId: "istanbul",
  waveTimer: null,
  waveSec: 0
};

function stopWave() {
  if (state.waveTimer) { cancelAnimationFrame(state.waveTimer); state.waveTimer = null; }
}

function setTab(tab) {
  stopWave();
  stopActiveGlobe();
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === tab));
  history.replaceState(null, "", `#${tab}`);
  window.scrollTo({ top: 0, behavior: "instant" });
  render();
}

/* ---------- 1) HARİTA · STRATA (3D FLY-TO GLOBE) ---------- */
function renderMapTab(root) {
  const events = data.events;
  const recent = [...events].sort((a, b) => (b.time_ms || 0) - (a.time_ms || 0)).slice(0, 6);
  const minT = events.reduce((m, e) => Math.min(m, e.time_ms || Infinity), Infinity);
  const maxT = events.reduce((m, e) => Math.max(m, e.time_ms || 0), 0);
  const spanT = Math.max(1, maxT - minT);

  const activeCity = WORLD_CITIES.find((c) => c.id === state.activeCityId) || WORLD_CITIES[0];
  let nearest = null, nearestKm = Infinity, within500 = 0, maxLocalMag = 0;
  for (const ev of events) {
    const d = haversineKm(ev.lat, ev.lon, activeCity.lat, activeCity.lon);
    if (d < nearestKm) { nearestKm = d; nearest = ev; }
    if (d <= 500) { within500++; if ((ev.mag ?? 0) > maxLocalMag) maxLocalMag = ev.mag; }
  }
  const clustering = computeClusters(events, 120, 48, 4);

  const canvas = el("canvas", { class: "map", width: 920, height: 500 });
  const detail = el("div", { class: "result" });
  function updateDetail(ev) {
    if (!ev) {
      detail.textContent = `${activeCity.name} (${localTime(activeCity.tz)}) — Son 30 günde 500 km çevresinde ${within500} deprem oldu${maxLocalMag ? ` (en büyüğü ${fmtMag(maxLocalMag)})` : ""}. En yakını ${nearest ? `${fmtNum(nearestKm)} km` : "—"}.`;
      return;
    }
    const km = haversineKm(ev.lat, ev.lon, activeCity.lat, activeCity.lon);
    detail.textContent = `${ev.place || "Deprem"} — Büyüklük ${fmtMag(ev.mag)} · Derinlik ${Math.round(ev.depth_km ?? 0)} km · Tarih: ${fmtDateShort(ev.time_ms)} · ${activeCity.name} şehrine ${fmtNum(km)} km`;
  }

  let globe = null;
  const ageBtn = el("button", { type: "button", class: `btn${state.mapMode === "age" ? " is-active" : ""}`, text: "Yeniden Eskiye Renk",
    onClick: () => { state.mapMode = "age"; renderMapTab(root); } });
  const grpBtn = el("button", { type: "button", class: `btn${state.mapMode === "groups" ? " is-active" : ""}`, text: `Peş Peşe Gruplar (${clustering.count})`,
    onClick: () => { state.mapMode = "groups"; renderMapTab(root); } });
  const worldBtn = el("button", { type: "button", class: "btn", text: "Dünyaya Dön",
    onClick: () => globe?.resetWorld() });

  const cityChips = el("div", { class: "city-chips" }, WORLD_CITIES.map((c) =>
    el("button", {
      type: "button",
      class: `chip${c.id === activeCity.id ? " is-active" : ""}`,
      text: `${c.name} · ${localTime(c.tz)}`,
      onClick: () => {
        state.activeCityId = c.id;
        state.selectedEvent = null;
        renderMapTab(root);
      }
    })
  ));

  const groupCards = clustering.groups.slice(0, 6).map((g) =>
    el("button", {
      type: "button",
      className: "recent-item",
      onClick: () => { state.mapMode = "groups"; globe?.flyTo(g.lon, g.lat, 1.85); }
    }, [
      el("span", { text: `Grup ${g.id}: ${g.place || "Bölge"} (${g.count} deprem)` }),
      el("span", { text: `En büyük ${fmtMag(g.maxMag)}` })
    ])
  );

  const recentList = el("div", { class: "recent-list" }, recent.map((ev, i) =>
    el("button", { type: "button", class: `recent-item${i === 0 ? " is-latest" : ""}`,
      onClick: () => { state.selectedEvent = ev; updateDetail(ev); globe?.flyTo(ev.lon, ev.lat, 1.9); } }, [
      el("span", { text: `${i === 0 ? "En yeni: " : ""}${ev.place || ev.id}` }),
      el("span", { text: `${fmtMag(ev.mag)} · ${fmtDateShort(ev.time_ms)}` })
    ])
  ));

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "STRATA: Dönen 3B Dünya ve peş peşe depremler." }),
      el("p", { text: `${data.feedSource} (${data.feedUpdatedMs ? fmtDateShort(data.feedUpdatedMs) : "—"}). Bir şehre tıkla: dünya o şehre yumuşakça yakınlaşsın.` })
    ]),
    el("section", { class: "grid-3" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: fmtNum(events.length) }), el("span", { class: "stat-label", text: "Son 30 gün (M4.5+)" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${within500} deprem` }), el("span", { class: "stat-label", text: `${activeCity.name} 500 km çevresi` })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: nearest ? `${fmtNum(nearestKm)} km` : "—" }), el("span", { class: "stat-label", text: `${activeCity.name} en yakın kayıt` })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row-between" }, [el("div", { class: "row" }, [ageBtn, grpBtn]), worldBtn]),
      cityChips,
      canvas,
      el("div", { class: "legend" }, state.mapMode === "age"
        ? [
            el("span", {}, [el("span", { class: "dot", style: "background:#ff3b3b;" }), "En yeni"]),
            el("span", {}, [el("span", { class: "dot", style: "background:#ff8a4c;" }), "Orta"]),
            el("span", {}, [el("span", { class: "dot", style: "background:#f2f5f3;" }), "Eski"]),
            el("span", {}, [el("span", { style: "display:inline-block;width:9px;height:9px;background:#7ce09b;margin-right:6px;vertical-align:middle;" }), "Şehir (kare)"])
          ]
        : [el("span", {}, "Aynı gruptaki depremler = 120 km ve 48 saat içinde peş peşe olmuş en az 4 deprem.")]),
      detail
    ]),
    el("section", { class: "card" }, [
      el("strong", { text: "En Son Depremler (tıkla → küre oraya gitsin)" }),
      recentList
    ]),
    groupCards.length
      ? el("section", { class: "card" }, [
          el("strong", { text: "Peş Peşe Oluşan Gruplar (tıkla → yakından gör)" }),
          el("div", { class: "recent-list" }, groupCards)
        ])
      : null
  );

  updateDetail(state.selectedEvent);

  const ordered = [...events].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  globe = mountGlobe(canvas, {
    initialLon: activeCity.lon,
    initialLat: activeCity.lat,
    initialZoom: 1.0,
    autoSpin: true,
    onClick(x, y, hitEvents, hitCities) {
      for (const hc of hitCities) {
        if (Math.hypot(x - hc.x, y - hc.y) < 14) {
          state.activeCityId = hc.city.id; state.selectedEvent = null;
          renderMapTab(root);
          return;
        }
      }
      let best = null, bestD = 16;
      for (const pt of hitEvents) {
        const d = Math.hypot(x - pt.x, y - pt.y);
        if (d < bestD + pt.r) { bestD = d; best = pt.ev; }
      }
      if (best) { state.selectedEvent = best; updateDetail(best); }
    },
    drawOverlay(ctx, { cLon, cLat, cx, cy, R }) {
      const hitEvents = [], hitCities = [];
      for (const ev of ordered) {
        const p = ortho(ev.lon, ev.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        const u = ((ev.time_ms || minT) - minT) / spanT;
        const isSel = state.selectedEvent && state.selectedEvent.id === ev.id;
        const r = isSel ? 7 : u > 0.85 ? 5 : 2.8;
        let color = ageColor(u);
        if (state.mapMode === "groups") {
          const cid = clustering.byId.get(ev.id);
          color = cid ? GROUP_COLORS[(cid - 1) % GROUP_COLORS.length] : "rgba(130,150,142,0.18)";
        }
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        if (isSel) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke(); }
        hitEvents.push({ x: p.x, y: p.y, r, ev });
      }
      for (const c of WORLD_CITIES) {
        const p = ortho(c.lon, c.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        const isAct = c.id === activeCity.id;
        const sz = isAct ? 9 : 5;
        ctx.fillStyle = isAct ? "#7ce09b" : "rgba(255,255,255,0.85)";
        ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
        if (isAct) {
          ctx.font = "700 12px system-ui, sans-serif";
          ctx.fillStyle = "#7ce09b";
          ctx.fillText(c.name, p.x + 8, p.y + 4);
        }
        hitCities.push({ x: p.x, y: p.y, city: c });
      }
      return { hitEvents, hitCities };
    }
  });
  globe.flyTo(activeCity.lon, activeCity.lat, 1.35);
}

/* ---------- 2) YOĞUNLUK · ORBIT (3D GLOBE + UNMISTAKABLE SWITCH) ---------- */
function renderOrbitTab(root) {
  const rec = state.orbitMode === "filtered" ? data.orbitFiltered : data.orbitOrigin;
  const origMult = data.orbitOrigin ? Math.exp(data.orbitOrigin.test_ig).toFixed(1).replace(".", ",") : "—";
  const filtMult = data.orbitFiltered ? Math.exp(data.orbitFiltered.test_ig).toFixed(1).replace(".", ",") : "—";
  const canvas = el("canvas", { class: "map", width: 920, height: 500 });

  const bOrig = el("button", { type: "button", class: `btn${state.orbitMode === "origin" ? " is-active" : ""}`, text: `Tüm Kayıtlar (${origMult}× · Yeşil)`,
    onClick: () => { state.orbitMode = "origin"; renderOrbitTab(root); } });
  const bFilt = el("button", { type: "button", class: `btn${state.orbitMode === "filtered" ? " is-active" : ""}`, text: `Düzeltilenler Hariç (${filtMult}× · Sarı)`,
    onClick: () => { state.orbitMode = "filtered"; renderOrbitTab(root); } });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "ORBIT: 3B Dünya üzerinde deprem yoğunluğu." }),
      el("p", { text: "1,0× rastgele tahmin demektir. Parlak yerler geçmişte sık deprem olan bölgelerdir; iki tuşa basıp yeşil ve sarı yoğunluk farkını kürede gör." })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${origMult}×` }), el("span", { class: "stat-label", text: "Tüm kayıtlar (yeşil)" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${filtMult}×` }), el("span", { class: "stat-label", text: "Sonradan düzeltilenler hariç (sarı)" })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row" }, [bOrig, bFilt]),
      canvas,
      el("div", { class: "result", text: state.orbitMode === "origin"
        ? `Yeşil mod aktif (${origMult}×): son 5 günde olan beyaz noktaların parlak yeşil alanların içine düştüğünü gör.`
        : `Sarı mod aktif (${filtMult}×): sonradan düzeltilmiş eski kayıtlar çıkarıldı. Böylece sonucun şişirilmediği dürüstçe test edildi.` })
    ])
  );

  const heatPts = [];
  const g = rec?.grid;
  if (g?.values && g?.lats && g?.lons) {
    for (let r = 0; r < g.lats.length; r += 2) {
      for (let c = 0; c < g.lons.length; c += 2) {
        const v = g.values[r]?.[c];
        if (v !== undefined && v >= 1.15) heatPts.push({ lon: g.lons[c], lat: g.lats[r], v });
      }
    }
  }
  const latestTest = [...data.events].sort((a, b) => (b.time_ms || 0) - (a.time_ms || 0)).slice(0, 45);
  const rgb = state.orbitMode === "filtered" ? "245,194,107" : "124,224,155";

  mountGlobe(canvas, {
    initialLon: 135,
    initialLat: 15,
    initialZoom: 1.0,
    autoSpin: true,
    drawOverlay(ctx, { cLon, cLat, cx, cy, R }) {
      for (const hp of heatPts) {
        const p = ortho(hp.lon, hp.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        const a = Math.min(0.75, (hp.v - 0.85) / 4.8) * p.depth;
        if (a < 0.05) continue;
        ctx.fillStyle = `rgba(${rgb},${a.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 12 + a * 12, 0, Math.PI * 2); ctx.fill();
      }
      for (const ev of latestTest) {
        const p = ortho(ev.lon, ev.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      return { hitEvents: [], hitCities: [] };
    }
  });
}

/* ---------- 3) SENSÖR PLANI · APERTURE (HONEST FRAMING) ---------- */
function renderSensorTab(root) {
  const sol = solveCoverage(data.events, state.sensorBudget, 300);
  const canvas = el("canvas", { class: "map", width: 920, height: 500 });
  const msg = el("div", { class: "result" });

  const budgetRow = el("div", { class: "city-chips" }, [4, 8, 12, 16].map((k) =>
    el("button", { type: "button", class: `chip${state.sensorBudget === k ? " is-active" : ""}`, text: `${k} nokta`,
      onClick: () => { state.sensorBudget = k; renderSensorTab(root); } })
  ));
  const sBtn = el("button", { type: "button", class: `btn${state.sensorMode === "smart" ? " is-active" : ""}`, text: "Akıllı Dağıt",
    onClick: () => { state.sensorMode = "smart"; renderSensorTab(root); } });
  const bBtn = el("button", { type: "button", class: `btn${state.sensorMode === "simple" ? " is-active" : ""}`, text: "Tek Yere Yığ",
    onClick: () => { state.sensorMode = "simple"; renderSensorTab(root); } });

  msg.textContent = state.sensorMode === "smart"
    ? `Son ${sol.testTotal} yeni deprem test edildi: akıllı dağıtım (${state.sensorBudget} nokta) ${sol.greedyHit} tanesini kapsadı.`
    : `Son ${sol.testTotal} yeni deprem test edildi: tek yere yığmak (${state.sensorBudget} nokta) sadece ${sol.baselineHit} tanesini kapsadı.`;

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "APERTURE: Sınırlı bütçe olsaydı nereye bakardık?" }),
      el("p", { text: "Gerçek sismik ağları devletler (AFAD, USGS, JMA vb.) zaten işletiyor. Burası bilimsel bir örnek: elinde sadece 4–16 noktalık bütçe olsaydı, hepsini tek yere yığmak mı yoksa dünyaya dağıtmak mı daha çok depremi yakalardı?" })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${sol.greedyHit} / ${sol.testTotal}` }), el("span", { class: "stat-label", text: `Akıllı dağıtım (son ${sol.testTotal} yeni depremde)` })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${sol.baselineHit} / ${sol.testTotal}` }), el("span", { class: "stat-label", text: `Tek yere yığma (son ${sol.testTotal} yeni depremde)` })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row-between" }, [el("div", { class: "row" }, [sBtn, bBtn]), budgetRow]),
      canvas,
      msg
    ])
  );

  const list = state.sensorMode === "smart" ? sol.greedy : sol.baseline;
  const ring = state.sensorMode === "smart" ? "#7ce09b" : "#f5c26b";
  mountGlobe(canvas, {
    initialLon: list[0]?.lon ?? 130,
    initialLat: list[0]?.lat ?? 15,
    initialZoom: 1.0,
    autoSpin: true,
    drawOverlay(ctx, { cLon, cLat, cx, cy, R }) {
      for (const ev of data.events) {
        const p = ortho(ev.lon, ev.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        ctx.fillStyle = "rgba(180,200,192,0.22)";
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < list.length; i++) {
        const p = ortho(list[i].lon, list[i].lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        ctx.fillStyle = state.sensorMode === "smart" ? "rgba(124,224,155,0.22)" : "rgba(245,194,107,0.22)";
        ctx.strokeStyle = ring; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "700 11px system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), p.x, p.y);
      }
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      return { hitEvents: [], hitCities: [] };
    }
  });
}

/* ---------- 4) DALGA SÜRESİ (EVERYDAY TURKISH) ---------- */
function renderWaveTab(root) {
  const choices = [...data.events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0)).slice(0, 12);
  if (!state.waveEventId && choices[0]) state.waveEventId = choices[0].id;

  const eqSel = el("select", {}, choices.map((ev) =>
    el("option", { value: ev.id, text: `${ev.place || "Deprem"} (Büyüklük ${fmtMag(ev.mag)})` })
  ));
  eqSel.value = state.waveEventId || "";
  const citySel = el("select", {}, WORLD_CITIES.map((c) =>
    el("option", { value: c.id, text: `${c.name} (${localTime(c.tz)})` })
  ));
  citySel.value = state.waveCityId;

  const canvas = el("canvas", { class: "wave-canvas", width: 920, height: 220 });
  const msg = el("div", { class: "result" });
  const runBtn = el("button", { type: "button", class: "btn btn-primary", textContent: "Yarışı Başlat" });
  runBtn.textContent = "Yarışı Başlat";

  function getInfo() {
    const ev = choices.find((e) => e.id === state.waveEventId) || choices[0];
    const city = WORLD_CITIES.find((c) => c.id === state.waveCityId) || WORLD_CITIES[0];
    const km = ev ? Math.max(10, haversineKm(ev.lat, ev.lon, city.lat, city.lon)) : 100;
    const firstSec = km / 6.0;
    const shakeSec = km / 3.5;
    return { ev, city, km, firstSec, shakeSec, gapSec: Math.max(0, shakeSec - firstSec) };
  }

  function updateMsg() {
    const info = getInfo();
    msg.textContent = `${info.city.name} şehrine mesafe ${fmtNum(info.km)} km. İlk haberci sinyal (P) ${fmtNum(info.firstSec)} sn’de, asıl sarsıntı (S) ${fmtNum(info.shakeSec)} sn’de varır. Aradaki kazanılan süre: ${fmtNum(info.gapSec)} saniye.`;
  }

  function draw() {
    const info = getInfo();
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#0b1210"; ctx.fillRect(0, 0, w, h);
    const x0 = 70, x1 = w - 70, span = x1 - x0;
    const y1 = 82, y2 = 148;

    ctx.strokeStyle = "#283a35"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, y2); ctx.lineTo(x1, y2); ctx.stroke();

    const p1 = Math.min(1, state.waveSec / Math.max(1, info.firstSec));
    const p2 = Math.min(1, state.waveSec / Math.max(1, info.shakeSec));

    ctx.strokeStyle = "#6fd3cc"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y1); ctx.lineTo(x0 + span * p1, y1); ctx.stroke();
    ctx.strokeStyle = "#f5c26b"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y2); ctx.lineTo(x0 + span * p2, y2); ctx.stroke();

    ctx.fillStyle = "#6fd3cc"; ctx.beginPath(); ctx.arc(x0 + span * p1, y1, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f5c26b"; ctx.beginPath(); ctx.arc(x0 + span * p2, y2, 9, 0, Math.PI * 2); ctx.fill();

    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillStyle = "#6fd3cc"; ctx.fillText(`1. İlk haberci sinyal (P) — çok hızlı, genelde hissedilmez (${fmtNum(info.firstSec)} sn)`, x0, y1 - 20);
    ctx.fillStyle = "#f5c26b"; ctx.fillText(`2. Asıl sarsıntı (S) — daha yavaş, binaları sallayan dalga (${fmtNum(info.shakeSec)} sn)`, x0, y2 - 20);
    ctx.fillStyle = "#9eb2aa"; ctx.fillText("Deprem yeri", x0, 196);
    ctx.textAlign = "right"; ctx.fillText(info.city.name, x1, 196); ctx.textAlign = "left";
  }

  function start() {
    stopWave();
    state.waveSec = 0;
    const info = getInfo();
    const speed = Math.max(info.shakeSec / 4.2, 2);
    function tick() {
      state.waveSec += 0.016 * speed;
      draw();
      if (state.waveSec >= info.shakeSec * 1.04) { state.waveTimer = null; runBtn.textContent = "Tekrar Başlat"; return; }
      state.waveTimer = requestAnimationFrame(tick);
    }
    runBtn.textContent = "İlerliyor…";
    state.waveTimer = requestAnimationFrame(tick);
  }

  eqSel.addEventListener("change", () => { stopWave(); state.waveEventId = eqSel.value; state.waveSec = 0; runBtn.textContent = "Yarışı Başlat"; updateMsg(); draw(); });
  citySel.addEventListener("change", () => { stopWave(); state.waveCityId = citySel.value; state.waveSec = 0; runBtn.textContent = "Yarışı Başlat"; updateMsg(); draw(); });
  runBtn.addEventListener("click", start);

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Deprem olduktan sonra asıl sarsıntı şehre kaç saniyede gelir?" }),
      el("p", { text: "Bu tahmin değildir. Deprem başladıktan sonra önce hızlı bir haberci sinyal gelir, arkasından asıl sarsıntı gelir. İkisi arasındaki saniye farkı bize hazırlık süresi kazandırır." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "grid-2" }, [
        el("label", { class: "field" }, ["Deprem seç", eqSel]),
        el("label", { class: "field" }, ["Şehir seç", citySel])
      ]),
      el("div", { class: "row" }, [runBtn]),
      canvas,
      msg
    ])
  );
  updateMsg();
  draw();
}

/* ---------- 5) HAKKINDA ---------- */
function renderAboutTab(root) {
  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "TELLURIC ne yapar, neden var?" }),
      el("p", { text: "Gerçek açık verileri herkesin anlayacağı 3D küre ve sade dille gösterir." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "qa" }, [
        el("h3", { text: "STRATA — Peş Peşe Deprem Grupları" }),
        el("p", { text: "120 km ve 48 saat içinde peş peşe olmuş en az 4 depremi aynı grupta toplar. Bir şehre veya gruba tıklayınca 3B dünya oraya yakınlaşır." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "ORBIT — Yoğunluk Modeli" }),
        el("p", { text: "Geçmiş depremlerin yoğunluk haritasını, hiç görmediği son 5 günün depremleriyle test eder. Düzeltilmiş kayıtları çıkarınca farkı dürüstçe gösterir." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "APERTURE — Sınırlı Bütçe Deneyi" }),
        el("p", { text: "Devletlerin mevcut ağlarının yerine geçmez; sınırlı bütçeyle (4–16 nokta) tek yere yığmak yerine dağıtmanın faydasını gerçek veriyle kanıtlar." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "Veri Kaynağı" }),
        el("p", { text: `${data.feedSource}. Kodlar GitHub üzerinde açıktır.` }),
        el("p", { style: "margin-top:8px;" }, [
          el("a", { class: "link", href: "https://github.com/batuhanerbenn03/telluric", target: "_blank", rel: "noopener noreferrer", text: "GitHub deposunu aç →" })
        ])
      ])
    ])
  );
}

function render() {
  const root = document.getElementById("view");
  if (!root) return;
  if (state.tab === "harita") renderMapTab(root);
  else if (state.tab === "orbit") renderOrbitTab(root);
  else if (state.tab === "sensor") renderSensorTab(root);
  else if (state.tab === "dalga") renderWaveTab(root);
  else renderAboutTab(root);
}

async function fetchLiveUsgs() {
  const res = await fetch(USGS_LIVE_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const geo = await res.json();
  const events = (geo?.features || [])
    .filter((f) => f?.geometry?.coordinates && f?.properties)
    .map((f) => {
      const [lon, lat, depth_km] = f.geometry.coordinates;
      return {
        id: f.id, lon, lat, depth_km: Number(depth_km ?? 0),
        mag: Number(f.properties.mag ?? 4.5), place: f.properties.place || f.id,
        time_ms: Number(f.properties.time ?? 0), url: f.properties.url || ""
      };
    });
  if (!events.length) throw new Error("Empty live feed");
  return { events, updatedMs: Number(geo?.metadata?.generated ?? Date.now()) };
}

async function init() {
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  const hash = (location.hash || "").replace("#", "");
  if (["harita", "orbit", "sensor", "dalga", "hakkinda"].includes(hash)) {
    state.tab = hash;
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === hash));
  }

  const [liveRes, mapRes, o1Res, o2Res] = await Promise.allSettled([
    fetchLiveUsgs(),
    fetch("./static-api/map_world.json").then((r) => r.json()),
    fetch("./static-api/orbit_group_origin.json").then((r) => r.json()),
    fetch("./static-api/orbit_group_revision_filtered.json").then((r) => r.json())
  ]);

  if (liveRes.status === "fulfilled") {
    data.events = liveRes.value.events;
    data.feedSource = "Canlı USGS akışı";
    data.feedUpdatedMs = liveRes.value.updatedMs;
  } else {
    try {
      const snap = await fetch("./static-api/catalog.json").then((r) => r.json());
      data.events = snap?.data?.events || [];
      data.feedSource = "Kayıtlı USGS anlık görüntüsü";
      data.feedUpdatedMs = snap?.data?.generated_ms || null;
    } catch { data.events = []; data.feedSource = "Veri alınamadı"; }
  }

  if (mapRes.status === "fulfilled") data.worldRings = compileWorldRings(mapRes.value?.data);
  if (o1Res.status === "fulfilled") data.orbitOrigin = o1Res.value?.data || null;
  if (o2Res.status === "fulfilled") data.orbitFiltered = o2Res.value?.data || null;

  render();
}

init();
