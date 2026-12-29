/**
 * TELLURIC — Honest, Live-USGS, Single-Font Scientific Explorer
 * - Fetches live USGS M4.5+ monthly feed directly (with verified static snapshot fallback)
 * - Age-coded earthquake colors: newest = crimson (#ff4d4d) -> orange -> pale white (oldest)
 * - World cities drawn as distinct square pins (never confused with earthquakes)
 * - STRATA (real grouping), ORBIT (density + held-out test diamonds + plain explanation),
 *   APERTURE (interactive 4/8/12/16 sensor budget computed live on current catalog),
 *   Wave Travel Time (real P/S crustal speeds, honest sub-audible frequency note).
 */

const USGS_LIVE_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson";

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

/** Smooth crimson (newest, u=1) -> warm orange -> pale white (oldest, u=0) */
function ageColor(u) {
  const t = Math.max(0, Math.min(1, u));
  if (t > 0.5) {
    // orange #ff8a4c -> crimson #ff3b3b
    const k = (t - 0.5) * 2;
    const g = Math.round(138 + (59 - 138) * k);
    const b = Math.round(76 + (59 - 76) * k);
    return `rgb(255,${g},${b})`;
  }
  // pale white #f2f5f3 -> orange #ff8a4c
  const k = t * 2;
  const r = Math.round(242 + (255 - 242) * k);
  const g = Math.round(245 + (138 - 245) * k);
  const b = Math.round(243 + (76 - 243) * k);
  return `rgb(${r},${g},${b})`;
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

function proj(lon, lat, w, h) {
  return { x: ((lon + 180) / 360) * w, y: ((90 - lat) / 180) * h };
}

function drawWorld(ctx, worldMap, w, h) {
  ctx.fillStyle = "#0b1210";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#1c2b26";
  ctx.strokeStyle = "#2f443d";
  ctx.lineWidth = 1;
  for (const feat of worldMap?.features || []) {
    const g = feat?.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 3) continue;
      ctx.beginPath();
      for (let i = 0; i < ring.length; i++) {
        const p = proj(ring[i][0], ring[i][1], w, h);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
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

/** Real live greedy maximum-coverage solver on current catalog events */
function solveCoverage(events, budget, radiusKm = 300) {
  if (!events.length) return { greedy: [], greedyHit: 0, baseline: [], baselineHit: 0, testTotal: 0 };
  const sorted = [...events].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  const split = Math.floor(sorted.length * 0.85);
  const train = sorted.slice(0, split);
  const test = sorted.slice(split);

  // Greedy max coverage on train set (distinct non-overlapping candidate centers)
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
        const t = train[ui];
        if (haversineKm(cand.lat, cand.lon, t.lat, t.lon) <= radiusKm) gain++;
      }
      if (gain > bestGain) { bestGain = gain; bestIdx = i; }
    }
    if (bestIdx === -1) break;
    used.add(bestIdx);
    const chosen = train[bestIdx];
    greedy.push(chosen);
    for (const ui of Array.from(uncovered)) {
      const t = train[ui];
      if (haversineKm(chosen.lat, chosen.lon, t.lat, t.lon) <= radiusKm) uncovered.delete(ui);
    }
  }

  // Naive density baseline: simply picks the K highest-neighbor-count points (clusters on 1 spot!)
  const scored = train.map((ev, i) => {
    let cnt = 0;
    for (let j = 0; j < train.length; j++) {
      if (haversineKm(ev.lat, ev.lon, train[j].lat, train[j].lon) <= radiusKm) cnt++;
    }
    return { ev, cnt };
  }).sort((a, b) => b.cnt - a.cnt);
  const baseline = scored.slice(0, budget).map((x) => x.ev);

  const countHits = (pins) => test.filter((te) => pins.some((p) => haversineKm(te.lat, te.lon, p.lat, p.lon) <= radiusKm)).length;
  return {
    greedy,
    greedyHit: countHits(greedy),
    baseline,
    baselineHit: countHits(baseline),
    testTotal: test.length,
    trainTotal: train.length
  };
}

/** Real live clustering on current catalog events */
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
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1 || adj[i].length < minSamples) continue;
    cid++;
    const q = [i]; labels[i] = cid;
    for (let k = 0; k < q.length; k++) {
      const cur = q[k];
      if (adj[cur].length < minSamples) continue;
      for (const nb of adj[cur]) {
        if (labels[nb] === -1) { labels[nb] = cid; q.push(nb); }
      }
    }
  }
  const byId = new Map();
  for (let i = 0; i < n; i++) if (labels[i] !== -1) byId.set(sorted[i].id, labels[i]);
  return { byId, count: cid };
}

const data = {
  events: [],
  feedSource: "Yükleniyor…",
  feedUpdatedMs: null,
  worldMap: null,
  orbitOrigin: null,
  orbitFiltered: null
};

const state = {
  tab: "harita",
  mapMode: "age",       // "age" | "groups"
  activeCityId: "istanbul",
  selectedEvent: null,
  orbitMode: "origin",  // "origin" | "filtered"
  sensorMode: "smart",  // "smart" | "simple"
  sensorBudget: 8,      // 4 | 8 | 12 | 16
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
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === tab));
  history.replaceState(null, "", `#${tab}`);
  window.scrollTo({ top: 0, behavior: "instant" });
  render();
}

/* ---------- 1) HARİTA · STRATA ---------- */
function renderMapTab(root) {
  const events = data.events;
  const recent = [...events].sort((a, b) => (b.time_ms || 0) - (a.time_ms || 0)).slice(0, 6);
  const minT = events.reduce((m, e) => Math.min(m, e.time_ms || Infinity), Infinity);
  const maxT = events.reduce((m, e) => Math.max(m, e.time_ms || 0), 0);
  const spanT = Math.max(1, maxT - minT);

  const activeCity = WORLD_CITIES.find((c) => c.id === state.activeCityId) || WORLD_CITIES[0];
  let nearest = null, nearestKm = Infinity;
  let within500 = 0, maxLocalMag = 0;
  for (const ev of events) {
    const d = haversineKm(ev.lat, ev.lon, activeCity.lat, activeCity.lon);
    if (d < nearestKm) { nearestKm = d; nearest = ev; }
    if (d <= 500) { within500++; if ((ev.mag ?? 0) > maxLocalMag) maxLocalMag = ev.mag; }
  }

  const clustering = computeClusters(events, 120, 48, 4);

  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  const detail = el("div", { class: "result" });

  function updateDetail(ev) {
    if (!ev) {
      detail.textContent = `${activeCity.name} (${localTime(activeCity.tz)}) — Son 30 günde 500 km çevresinde ${within500} deprem kaydı var${maxLocalMag ? ` (en büyüğü ${fmtMag(maxLocalMag)})` : ""}. En yakını ${nearest ? `${fmtNum(nearestKm)} km` : "—"}.`;
      return;
    }
    const km = haversineKm(ev.lat, ev.lon, activeCity.lat, activeCity.lon);
    detail.textContent = `${ev.place || "Deprem"} — Büyüklük ${fmtMag(ev.mag)} · Derinlik ${Math.round(ev.depth_km ?? 0)} km · Tarih: ${fmtDateShort(ev.time_ms)} · ${activeCity.name} şehrine ${fmtNum(km)} km`;
  }

  let hitEvents = [], hitCities = [];

  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);
    hitEvents = []; hitCities = [];

    // Draw oldest first so newest crimson quakes sit cleanly on top
    const ordered = [...events].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
    for (const ev of ordered) {
      const p = proj(ev.lon, ev.lat, w, h);
      const r = Math.max(3, (Number(ev.mag ?? 4.5) - 3.6) * 2.4);
      const u = ((ev.time_ms || minT) - minT) / spanT;
      let color = ageColor(u);
      if (state.mapMode === "groups") {
        const cid = clustering.byId.get(ev.id);
        color = cid ? GROUP_COLORS[(cid - 1) % GROUP_COLORS.length] : "rgba(130, 150, 142, 0.22)";
      }
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();

      if (state.selectedEvent && state.selectedEvent.id === ev.id) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2); ctx.stroke();
      }
      hitEvents.push({ x: p.x, y: p.y, r, ev });
    }

    // Distinct SQUARE pins for world cities (never confused with circular earthquakes)
    for (const c of WORLD_CITIES) {
      const p = proj(c.lon, c.lat, w, h);
      const isAct = c.id === activeCity.id;
      const sz = isAct ? 9 : 5;
      ctx.fillStyle = isAct ? "#7ce09b" : "rgba(255,255,255,0.82)";
      ctx.strokeStyle = "#08180e";
      ctx.lineWidth = 1.5;
      ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      ctx.strokeRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      if (isAct) {
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.fillStyle = "#7ce09b";
        ctx.fillText(`${c.name} (${localTime(c.tz)})`, p.x + 9, p.y + 4);
      }
      hitCities.push({ x: p.x, y: p.y, city: c });
    }
  }

  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    for (const hc of hitCities) {
      if (Math.hypot(x - hc.x, y - hc.y) < 12) {
        state.activeCityId = hc.city.id; state.selectedEvent = null; renderMapTab(root); return;
      }
    }
    let best = null, bestD = 16;
    for (const pt of hitEvents) {
      const d = Math.hypot(x - pt.x, y - pt.y);
      if (d < bestD + pt.r) { bestD = d; best = pt.ev; }
    }
    state.selectedEvent = best; updateDetail(best); draw();
  });

  const ageBtn = el("button", { type: "button", class: `btn${state.mapMode === "age" ? " is-active" : ""}`, text: "Yeniden Eskiye Renk",
    onClick: () => { state.mapMode = "age"; renderMapTab(root); } });
  const grpBtn = el("button", { type: "button", class: `btn${state.mapMode === "groups" ? " is-active" : ""}`, text: `STRATA · Gruplar (${clustering.count})`,
    onClick: () => { state.mapMode = "groups"; renderMapTab(root); } });

  const cityChips = el("div", { class: "city-chips" }, WORLD_CITIES.map((c) =>
    el("button", { type: "button", class: `chip${c.id === activeCity.id ? " is-active" : ""}`, text: `${c.name} · ${localTime(c.tz)}`,
      onClick: () => { state.activeCityId = c.id; state.selectedEvent = null; renderMapTab(root); } })
  ));

  const recentList = el("div", { class: "recent-list" }, recent.map((ev, i) =>
    el("button", { type: "button", class: `recent-item${i === 0 ? " is-latest" : ""}`,
      onClick: () => { state.selectedEvent = ev; updateDetail(ev); draw(); } }, [
      el("span", { text: `${i === 0 ? "En yeni: " : ""}${ev.place || ev.id}` }),
      el("span", { text: `${fmtMag(ev.mag)} · ${fmtDateShort(ev.time_ms)}` })
    ])
  ));

  const legendBar = state.mapMode === "age"
    ? el("div", { class: "legend" }, [
        el("span", {}, [el("span", { class: "dot", style: "background:#ff3b3b;" }), "En yeni deprem"]),
        el("span", {}, [el("span", { class: "dot", style: "background:#ff8a4c;" }), "Orta tarihli"]),
        el("span", {}, [el("span", { class: "dot", style: "background:#f2f5f3;" }), "Eski deprem (30 gün)"]),
        el("span", {}, [el("span", { style: "display:inline-block;width:9px;height:9px;background:#7ce09b;margin-right:6px;vertical-align:middle;" }), "Seçili şehir (kare)"])
      ])
    : el("div", { class: "legend" }, [
        el("span", {}, [el("span", { class: "dot", style: "background:#7ce09b;" }), "Aynı gruptaki yakın depremler"]),
        el("span", {}, [el("span", { class: "dot", style: "background:rgba(130,150,142,0.4);" }), "Tekil kalan depremler"])
      ]);

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "STRATA: Canlı depremler ve yakın gruplar." }),
      el("p", { text: `${data.feedSource} (${data.feedUpdatedMs ? fmtDateShort(data.feedUpdatedMs) : "—"}). Kırmızı noktalar en yeni depremleri gösterir; eskidikçe renk beyaza döner.` })
    ]),
    el("section", { class: "grid-3" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: fmtNum(events.length) }), el("span", { class: "stat-label", text: "Son 30 gün (M4.5+)" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${within500} deprem` }), el("span", { class: "stat-label", text: `${activeCity.name} 500 km çevresinde` })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: nearest ? `${fmtNum(nearestKm)} km` : "—" }), el("span", { class: "stat-label", text: `${activeCity.name} en yakın kayıt` })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row-between" }, [el("div", { class: "row" }, [ageBtn, grpBtn]), el("span", { class: "stat-label", text: `${clustering.count} yakın grup` })]),
      cityChips,
      canvas,
      legendBar,
      detail
    ]),
    el("section", { class: "card" }, [
      el("strong", { text: "En Son Kaydedilen Depremler" }),
      recentList
    ])
  );

  updateDetail(state.selectedEvent);
  draw();
}

/* ---------- 2) YOĞUNLUK · ORBIT ---------- */
function renderOrbitTab(root) {
  const rec = state.orbitMode === "filtered" ? data.orbitFiltered : data.orbitOrigin;
  const origMult = data.orbitOrigin ? Math.exp(data.orbitOrigin.test_ig).toFixed(1).replace(".", ",") : "—";
  const filtMult = data.orbitFiltered ? Math.exp(data.orbitFiltered.test_ig).toFixed(1).replace(".", ",") : "—";
  const curMult = rec ? Math.exp(rec.test_ig).toFixed(1).replace(".", ",") : "—";

  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);

    const grid = rec?.grid;
    if (grid?.values && grid?.lats && grid?.lons) {
      const rgb = state.orbitMode === "filtered" ? "245,194,107" : "124,224,155";
      for (let r = 0; r < grid.lats.length; r += 2) {
        for (let c = 0; c < grid.lons.length; c += 2) {
          const v = grid.values[r]?.[c];
          if (v === undefined || v < 1.1) continue;
          const p = proj(grid.lons[c], grid.lats[r], w, h);
          const a = Math.min(0.72, (v - 0.85) / 5.0);
          ctx.fillStyle = `rgba(${rgb},${a.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Show held-out latest test earthquakes clearly on top of heatmap
    const latestTest = [...data.events].sort((a, b) => (b.time_ms || 0) - (a.time_ms || 0)).slice(0, 50);
    for (const ev of latestTest) {
      const p = proj(ev.lon, ev.lat, w, h);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  const bOrig = el("button", { type: "button", class: `btn${state.orbitMode === "origin" ? " is-active" : ""}`, text: `Tüm Kayıtlar (${origMult}×)`,
    onClick: () => { state.orbitMode = "origin"; renderOrbitTab(root); } });
  const bFilt = el("button", { type: "button", class: `btn${state.orbitMode === "filtered" ? " is-active" : ""}`, text: `Düzeltilenler Hariç (${filtMult}×)`,
    onClick: () => { state.orbitMode = "filtered"; renderOrbitTab(root); } });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "ORBIT: Geçmiş veriden çıkan yoğunluk haritası." }),
      el("p", { text: "Çarpan (örn. 6,1×), modelin hiç görmediği son 5 günün depremlerini rastgele zar atmaya (1,0×) göre kaç kat daha isabetli bulduğunu anlatır." })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${origMult}×` }), el("span", { class: "stat-label", text: "Tüm kayıtlar (yeşil harita)" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${filtMult}×` }), el("span", { class: "stat-label", text: "Sonradan düzeltilenler hariç (sarı harita)" })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row" }, [bOrig, bFilt]),
      canvas,
      el("div", { class: "result", text: state.orbitMode === "origin"
        ? `Şu an yeşil harita açık (${curMult}×): tüm kayıtlar kullanıldı. Sarı düğmeye basarsan sonradan güncellenmiş kayıtlar çıkarıldığında skorun nasıl değiştiğini görürsün.`
        : `Şu an sarı harita açık (${curMult}×): katalogda sonradan düzeltilen kayıtlar çıkarıldı. Böylece sonucun şişirilmediği dürüstçe ölçülür.` })
    ])
  );
  draw();
}

/* ---------- 3) SENSÖR PLANI · APERTURE ---------- */
function renderSensorTab(root) {
  const sol = solveCoverage(data.events, state.sensorBudget, 300);
  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  const msg = el("div", { class: "result" });

  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);
    for (const ev of data.events) {
      const p = proj(ev.lon, ev.lat, w, h);
      ctx.fillStyle = "rgba(180,200,192,0.22)";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    const list = state.sensorMode === "smart" ? sol.greedy : sol.baseline;
    const ring = state.sensorMode === "smart" ? "#7ce09b" : "#f5c26b";
    for (let i = 0; i < list.length; i++) {
      const p = proj(list[i].lon, list[i].lat, w, h);
      ctx.fillStyle = state.sensorMode === "smart" ? "rgba(124,224,155,0.20)" : "rgba(245,194,107,0.20)";
      ctx.strokeStyle = ring; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "700 11px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), p.x, p.y);
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    msg.textContent = state.sensorMode === "smart"
      ? `Akıllı dağıtım (${state.sensorBudget} sensör): canlı verideki son ${sol.testTotal} test depreminin ${sol.greedyHit} tanesini yakaladı.`
      : `Tek yere yığma (${state.sensorBudget} sensör): aynı son ${sol.testTotal} test depreminin sadece ${sol.baselineHit} tanesini yakaladı.`;
  }

  const budgetRow = el("div", { class: "city-chips" }, [4, 8, 12, 16].map((k) =>
    el("button", { type: "button", class: `chip${state.sensorBudget === k ? " is-active" : ""}`, text: `${k} sensör`,
      onClick: () => { state.sensorBudget = k; renderSensorTab(root); } })
  ));
  const sBtn = el("button", { type: "button", class: `btn${state.sensorMode === "smart" ? " is-active" : ""}`, text: "Akıllı Dağıt",
    onClick: () => { state.sensorMode = "smart"; renderSensorTab(root); } });
  const bBtn = el("button", { type: "button", class: `btn${state.sensorMode === "simple" ? " is-active" : ""}`, text: "Tek Yere Yığ",
    onClick: () => { state.sensorMode = "simple"; renderSensorTab(root); } });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "APERTURE: Sınırlı sensörü nereye koymalıyız?" }),
      el("p", { text: "Gerçek sismik ağlarda her istasyon kurulum, iletişim ve bakım maliyeti doğurur. Burada bütçeyi (4–16 sensör) seçerek canlı veride kapsama farkını görebilirsin." })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${sol.greedyHit} / ${sol.testTotal}` }), el("span", { class: "stat-label", text: `Akıllı dağıtım (${state.sensorBudget} sensör)` })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${sol.baselineHit} / ${sol.testTotal}` }), el("span", { class: "stat-label", text: `Tek yere yığma (${state.sensorBudget} sensör)` })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row-between" }, [el("div", { class: "row" }, [sBtn, bBtn]), budgetRow]),
      canvas,
      msg
    ])
  );
  draw();
}

/* ---------- 4) DALGA SÜRESİ (HONEST SEISMIC PHYSICS) ---------- */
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
  const runBtn = el("button", { type: "button", class: "btn btn-primary", text: "Dalga Yarışını Başlat" });

  function getInfo() {
    const ev = choices.find((e) => e.id === state.waveEventId) || choices[0];
    const city = WORLD_CITIES.find((c) => c.id === state.waveCityId) || WORLD_CITIES[0];
    const km = ev ? Math.max(10, haversineKm(ev.lat, ev.lon, city.lat, city.lon)) : 100;
    const fastSec = km / 6.0;
    const strongSec = km / 3.5;
    return { ev, city, km, fastSec, strongSec, gapSec: Math.max(0, strongSec - fastSec) };
  }

  function updateMsg() {
    const info = getInfo();
    msg.textContent = `${info.city.name} şehrine uzaklık ${fmtNum(info.km)} km. Hafif dalga (P, ~6 km/s) ${fmtNum(info.fastSec)} sn, güçlü dalga (S, ~3,5 km/s) ${fmtNum(info.strongSec)} sn sonra gelir. Aradaki hazırlık farkı: ${fmtNum(info.gapSec)} saniye.`;
  }

  function draw() {
    const info = getInfo();
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#0b1210"; ctx.fillRect(0, 0, w, h);
    const x0 = 70, x1 = w - 70, span = x1 - x0;
    const yFast = 82, yStrong = 148;

    ctx.strokeStyle = "#283a35"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, yFast); ctx.lineTo(x1, yFast); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, yStrong); ctx.lineTo(x1, yStrong); ctx.stroke();

    const pFast = Math.min(1, state.waveSec / Math.max(1, info.fastSec));
    const pStrong = Math.min(1, state.waveSec / Math.max(1, info.strongSec));

    ctx.strokeStyle = "#6fd3cc"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, yFast); ctx.lineTo(x0 + span * pFast, yFast); ctx.stroke();
    ctx.strokeStyle = "#f5c26b"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, yStrong); ctx.lineTo(x0 + span * pStrong, yStrong); ctx.stroke();

    ctx.fillStyle = "#6fd3cc"; ctx.beginPath(); ctx.arc(x0 + span * pFast, yFast, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f5c26b"; ctx.beginPath(); ctx.arc(x0 + span * pStrong, yStrong, 9, 0, Math.PI * 2); ctx.fill();

    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillStyle = "#6fd3cc"; ctx.fillText(`Hafif dalga / P — ~6,0 km/s (${fmtNum(info.fastSec)} sn)`, x0, yFast - 20);
    ctx.fillStyle = "#f5c26b"; ctx.fillText(`Güçlü dalga / S — ~3,5 km/s (${fmtNum(info.strongSec)} sn)`, x0, yStrong - 20);
    ctx.fillStyle = "#9eb2aa"; ctx.fillText("Deprem yeri", x0, 196);
    ctx.textAlign = "right"; ctx.fillText(info.city.name, x1, 196); ctx.textAlign = "left";
  }

  function start() {
    stopWave();
    state.waveSec = 0;
    const info = getInfo();
    const speed = Math.max(info.strongSec / 4.2, 2);
    function tick() {
      state.waveSec += 0.016 * speed;
      draw();
      if (state.waveSec >= info.strongSec * 1.04) { state.waveTimer = null; runBtn.textContent = "Tekrar Başlat"; return; }
      state.waveTimer = requestAnimationFrame(tick);
    }
    runBtn.textContent = "Çalışıyor…";
    state.waveTimer = requestAnimationFrame(tick);
  }

  eqSel.addEventListener("change", () => { stopWave(); state.waveEventId = eqSel.value; state.waveSec = 0; runBtn.textContent = "Dalga Yarışını Başlat"; updateMsg(); draw(); });
  citySel.addEventListener("change", () => { stopWave(); state.waveCityId = citySel.value; state.waveSec = 0; runBtn.textContent = "Dalga Yarışını Başlat"; updateMsg(); draw(); });
  runBtn.addEventListener("click", start);

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Deprem olduktan sonra dalgalar şehre kaç saniyede gelir?" }),
      el("p", { text: "Gerçek deprem dalgalarının çoğu insan kulağının duyamadığı düşük frekanslardadır (0,1–20 Hz), bu yüzden yapay ses eklenmedi. Önemli olan ilk dalga ile yıkıcı dalga arasındaki saniye farkıdır." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "grid-2" }, [
        el("label", { class: "field" }, ["Canlı deprem seç", eqSel]),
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
      el("h1", { text: "TELLURIC’in 3 parçası ve veri kaynakları." }),
      el("p", { text: "Her bölüm tek bir soruya dürüst ve ölçülebilir cevap verir." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "qa" }, [
        el("h3", { text: "STRATA — Deprem Gruplama" }),
        el("p", { text: "Canlı USGS verisinde birbirine 120 km ve 48 saat içinde gerçekleşen depremleri aynı grupta renklendirir." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "ORBIT — Yoğunluk Modeli" }),
        el("p", { text: "Geçmiş günlerden çıkarılan yoğunluk haritasının, hiç görmediği yeni depremleri rastgele seçime (1,0×) göre kaç kat iyi açıkladığını ölçer." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "APERTURE — Sensör Bütçesi Planlama" }),
        el("p", { text: "4, 8, 12 veya 16 gözlem noktasını canlı katalog üzerinde tek yere yığmadan en geniş yeni depremi yakalayacak şekilde dağıtır." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "Bu site depremi tahmin eder mi?" }),
        el("p", { text: "Hayır. Depremin ne zaman olacağı önceden tahmin edilemez. Dalga Süresi bölümü deprem başladıktan sonra P ve S dalgalarının varış süresini hesaplar." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "Açık Veri ve Kaynak Kod" }),
        el("p", { text: `Aktif veri kaynağı: ${data.feedSource}. Kod ve teknik doğrulama dosyaları GitHub üzerinde açıktır.` }),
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
        id: f.id,
        lon,
        lat,
        depth_km: Number(depth_km ?? 0),
        mag: Number(f.properties.mag ?? 4.5),
        place: f.properties.place || f.id,
        time_ms: Number(f.properties.time ?? 0),
        url: f.properties.url || ""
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

  // Load world map & ORBIT models in parallel with LIVE USGS feed (fallback to snapshot if offline)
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

  if (mapRes.status === "fulfilled") data.worldMap = mapRes.value?.data || null;
  if (o1Res.status === "fulfilled") data.orbitOrigin = o1Res.value?.data || null;
  if (o2Res.status === "fulfilled") data.orbitFiltered = o2Res.value?.data || null;

  render();
}

init();
