/**
 * TELLURIC — Clean, Calm, Single-Font Interactive UI
 * Clearly presents STRATA, ORBIT, APERTURE, major world cities with local times,
 * latest earthquakes, and P/S wave arrival simulator with real Web Audio frequencies.
 */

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
  ctx.fillStyle = "#1d2d28";
  ctx.strokeStyle = "#304740";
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

const data = {
  events: [],
  worldMap: null,
  groups: null,
  orbitOrigin: null,
  orbitFiltered: null,
  sensors: null
};

const state = {
  tab: "harita",
  mapMode: "all",       // "all" | "groups"
  activeCityId: "istanbul",
  selectedEvent: null,
  orbitMode: "origin",  // "origin" | "filtered"
  sensorMode: "smart",  // "smart" | "simple"
  waveEventId: null,
  waveCityId: "istanbul",
  waveSound: true,
  waveTimer: null,
  waveSec: 0,
  pPlayed: false,
  sPlayed: false
};

let audioCtx = null;
function playTone(freqHz, durationSec, gainPeak) {
  if (!state.waveSound) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = freqHz < 120 ? "triangle" : "sine";
    osc.frequency.value = freqHz;
    gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, audioCtx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + durationSec + 0.02);
  } catch { /* ignore */ }
}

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
  const newestId = recent[0]?.id;
  const biggest = [...events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0))[0];
  const activeCity = WORLD_CITIES.find((c) => c.id === state.activeCityId) || WORLD_CITIES[0];

  let nearest = null, nearestKm = Infinity;
  for (const ev of events) {
    const d = haversineKm(ev.lat, ev.lon, activeCity.lat, activeCity.lon);
    if (d < nearestKm) { nearestKm = d; nearest = ev; }
  }

  const groupMap = new Map();
  for (const m of data.groups?.members || []) if (m.cluster_id) groupMap.set(m.event_id, m.cluster_id);
  const groupCount = data.groups?.cluster_count ?? 0;

  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  const detail = el("div", { class: "result" });

  function updateDetail(ev) {
    if (!ev) {
      detail.textContent = `${activeCity.name} (yerel saat ${localTime(activeCity.tz)}) — En yakın deprem ${fmtNum(nearestKm)} km uzaklıkta. Başka bir şehre veya deprem noktasına tıkla.`;
      return;
    }
    const km = haversineKm(ev.lat, ev.lon, activeCity.lat, activeCity.lon);
    detail.textContent = `${ev.place || "Deprem"} — Büyüklük ${fmtMag(ev.mag)} · Derinlik ${Math.round(ev.depth_km ?? 0)} km · ${activeCity.name} şehrine ${fmtNum(km)} km`;
  }

  let hitEvents = [];
  let hitCities = [];

  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);
    hitEvents = [];
    hitCities = [];

    for (const ev of events) {
      const p = proj(ev.lon, ev.lat, w, h);
      const r = Math.max(3, (Number(ev.mag ?? 4.5) - 3.6) * 2.5);
      let color = "rgba(124, 224, 155, 0.78)";
      if (state.mapMode === "groups") {
        const cid = groupMap.get(ev.id);
        if (cid) color = GROUP_COLORS[Math.max(0, parseInt(cid.replace(/\D/g, ""), 10) - 1) % GROUP_COLORS.length];
        else color = "rgba(130, 150, 142, 0.24)";
      }
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();

      if (ev.id === newestId) {
        ctx.strokeStyle = "#f5c26b";
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2); ctx.stroke();
      }
      if (state.selectedEvent && state.selectedEvent.id === ev.id) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 7, 0, Math.PI * 2); ctx.stroke();
      }
      hitEvents.push({ x: p.x, y: p.y, r, ev });
    }

    // World cities as clickable pins
    for (const c of WORLD_CITIES) {
      const p = proj(c.lon, c.lat, w, h);
      const isAct = c.id === activeCity.id;
      ctx.fillStyle = isAct ? "#f5c26b" : "rgba(255, 255, 255, 0.8)";
      ctx.beginPath(); ctx.arc(p.x, p.y, isAct ? 5.5 : 3, 0, Math.PI * 2); ctx.fill();
      if (isAct) {
        ctx.font = "700 12px system-ui, sans-serif";
        ctx.fillStyle = "#f5c26b";
        ctx.fillText(`${c.name} (${localTime(c.tz)})`, p.x + 8, p.y + 4);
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
        state.activeCityId = hc.city.id;
        state.selectedEvent = null;
        renderMapTab(root);
        return;
      }
    }
    let best = null, bestD = 16;
    for (const pt of hitEvents) {
      const d = Math.hypot(x - pt.x, y - pt.y);
      if (d < bestD + pt.r) { bestD = d; best = pt.ev; }
    }
    state.selectedEvent = best;
    updateDetail(best);
    draw();
  });

  const allBtn = el("button", { type: "button", class: `btn${state.mapMode === "all" ? " is-active" : ""}`, text: "Tüm Depremler",
    onClick: () => { state.mapMode = "all"; renderMapTab(root); } });
  const grpBtn = el("button", { type: "button", class: `btn${state.mapMode === "groups" ? " is-active" : ""}`, text: `STRATA · Gruplar (${groupCount})`,
    onClick: () => { state.mapMode = "groups"; renderMapTab(root); } });

  const cityChips = el("div", { class: "city-chips" }, WORLD_CITIES.map((c) =>
    el("button", {
      type: "button",
      class: `chip${c.id === activeCity.id ? " is-active" : ""}`,
      text: `${c.name} · ${localTime(c.tz)}`,
      onClick: () => { state.activeCityId = c.id; state.selectedEvent = null; renderMapTab(root); }
    })
  ));

  const recentList = el("div", { class: "recent-list" }, recent.map((ev, i) =>
    el("button", {
      type: "button",
      class: `recent-item${i === 0 ? " is-latest" : ""}`,
      onClick: () => { state.selectedEvent = ev; updateDetail(ev); draw(); }
    }, [
      el("span", { text: `${i === 0 ? "En son: " : ""}${ev.place || ev.id}` }),
      el("span", { text: `${fmtMag(ev.mag)} · ${fmtDateShort(ev.time_ms)}` })
    ])
  ));

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "STRATA: Birbirine yakın depremleri grupla." }),
      el("p", { text: "Aşağıdaki harita son bir ayın gerçek depremlerini gösterir. Bir şehre tıkla, yerel saatini ve ona en yakın depremi hemen gör." })
    ]),
    el("section", { class: "grid-3" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: fmtNum(events.length) }), el("span", { class: "stat-label", text: "Gerçek deprem kaydı" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: biggest ? fmtMag(biggest.mag) : "—" }), el("span", { class: "stat-label", text: "En büyük büyüklük" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: nearest ? `${fmtNum(nearestKm)} km` : "—" }), el("span", { class: "stat-label", text: `${activeCity.name} şehrine en yakın` })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row-between" }, [el("div", { class: "row" }, [allBtn, grpBtn]), el("span", { class: "stat-label", text: "Altın halka = en son deprem" })]),
      cityChips,
      canvas,
      detail
    ]),
    el("section", { class: "card" }, [
      el("strong", { text: "Son Depremler (tıkla ve haritada gör)" }),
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
          const a = Math.min(0.68, (v - 0.9) / 5.2);
          ctx.fillStyle = `rgba(${rgb},${a.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    for (const ev of data.events) {
      const p = proj(ev.lon, ev.lat, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  const bOrig = el("button", { type: "button", class: `btn${state.orbitMode === "origin" ? " is-active" : ""}`, text: `Tüm Kayıtlar (${origMult}×)`,
    onClick: () => { state.orbitMode = "origin"; renderOrbitTab(root); } });
  const bFilt = el("button", { type: "button", class: `btn${state.orbitMode === "filtered" ? " is-active" : ""}`, text: `Düzeltilenler Hariç (${filtMult}×)`,
    onClick: () => { state.orbitMode = "filtered"; renderOrbitTab(root); } });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "ORBIT: Geçmiş depremler yenilerini açıklıyor mu?" }),
      el("p", { text: "İlk günlerin kayıtlarından bir yoğunluk haritası çıkarılır, sonra hiç görmediği son 5 günün depremleriyle test edilir. Bu deprem tahmini değildir." })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${origMult}×` }), el("span", { class: "stat-label", text: "Tüm kayıtlarla rastgeleden iyi" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: `${filtMult}×` }), el("span", { class: "stat-label", text: "Sonradan düzeltilenler çıkarılınca" })])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row" }, [bOrig, bFilt]),
      canvas,
      el("div", { class: "result", text: `Parlak alanlar depremlerin sıklaştığı yerleri gösterir. Rastgele seçim 1,0× sayılır; bu model ${curMult}× daha isabetli.` })
    ])
  );
  draw();
}

/* ---------- 3) 8 SENSÖR · APERTURE ---------- */
function renderSensorTab(root) {
  const g = data.sensors?.greedy;
  const b = data.sensors?.baseline;
  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  const msg = el("div", { class: "result" });

  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);
    for (const ev of data.events) {
      const p = proj(ev.lon, ev.lat, w, h);
      ctx.fillStyle = "rgba(180,200,192,0.24)";
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    const list = state.sensorMode === "smart" ? (g?.selected || []) : (b?.selected || []);
    const ring = state.sensorMode === "smart" ? "#7ce09b" : "#f5c26b";
    for (let i = 0; i < list.length; i++) {
      const p = proj(list[i].lon, list[i].lat, w, h);
      ctx.fillStyle = state.sensorMode === "smart" ? "rgba(124,224,155,0.20)" : "rgba(245,194,107,0.20)";
      ctx.strokeStyle = ring;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "700 12px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), p.x, p.y);
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    if (g && b) {
      msg.textContent = state.sensorMode === "smart"
        ? `Akıllı dağıtım: 8 sensör yeni ${g.test_total} depremden ${g.test_covered} tanesini yakaladı.`
        : `Tek yere yığma: 8 sensör yeni ${b.test_total} depremden sadece ${b.test_covered} tanesini yakaladı.`;
    }
  }

  const sBtn = el("button", { type: "button", class: `btn${state.sensorMode === "smart" ? " is-active" : ""}`, text: "Akıllı Dağıt",
    onClick: () => { state.sensorMode = "smart"; renderSensorTab(root); } });
  const bBtn = el("button", { type: "button", class: `btn${state.sensorMode === "simple" ? " is-active" : ""}`, text: "Tek Yere Yığ",
    onClick: () => { state.sensorMode = "simple"; renderSensorTab(root); } });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "APERTURE: 8 sensörü nereye koyarsak daha çok yakalarız?" }),
      el("p", { text: "Bütçemiz sınırlı. Sensörleri aynı yere yığmak yerine dünyaya akıllıca dağıtınca kaç yeni depremi yakaladığımızı canlı gör." })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: g ? `${g.test_covered} / ${g.test_total}` : "—" }), el("span", { class: "stat-label", text: "Akıllı dağıtım yakaladı" })]),
      el("div", { class: "stat" }, [el("span", { class: "stat-value", text: b ? `${b.test_covered} / ${b.test_total}` : "—" }), el("span", { class: "stat-label", text: "Tek yere yığmak yakaladı" })])
    ]),
    el("section", { class: "card" }, [el("div", { class: "row" }, [sBtn, bBtn]), canvas, msg])
  );
  draw();
}

/* ---------- 4) DALGA HIZI & GERÇEK FREKANS SESİ ---------- */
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
  const runBtn = el("button", { type: "button", class: "btn btn-primary", text: "Dalgayı ve Sesi Başlat" });
  const soundBtn = el("button", { type: "button", class: `btn${state.waveSound ? " is-active" : ""}`, text: state.waveSound ? "Ses: Açık" : "Ses: Kapalı" });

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
    msg.textContent = `${info.city.name} şehrine uzaklık ${fmtNum(info.km)} km. Hafif dalga (P) ${fmtNum(info.fastSec)} sn, güçlü dalga (S) ${fmtNum(info.strongSec)} sn sonra gelir. Hazırlık farkı: ${fmtNum(info.gapSec)} saniye.`;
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
    ctx.fillStyle = "#6fd3cc"; ctx.fillText(`Hafif dalga / P — 260 Hz (${fmtNum(info.fastSec)} sn)`, x0, yFast - 20);
    ctx.fillStyle = "#f5c26b"; ctx.fillText(`Güçlü dalga / S — 68 Hz (${fmtNum(info.strongSec)} sn)`, x0, yStrong - 20);
    ctx.fillStyle = "#9eb2aa"; ctx.fillText("Deprem yeri", x0, 196);
    ctx.textAlign = "right"; ctx.fillText(info.city.name, x1, 196); ctx.textAlign = "left";
  }

  function start() {
    stopWave();
    state.waveSec = 0; state.pPlayed = false; state.sPlayed = false;
    const info = getInfo();
    const speed = Math.max(info.strongSec / 4.2, 2);
    function tick() {
      state.waveSec += 0.016 * speed;
      if (!state.pPlayed && state.waveSec >= info.fastSec) {
        state.pPlayed = true;
        playTone(260, 0.25, 0.14); // Crisp P-wave alert tone
      }
      if (!state.sPlayed && state.waveSec >= info.strongSec) {
        state.sPlayed = true;
        playTone(68, 0.65, 0.28); // Deep S-wave rumble tone
      }
      draw();
      if (state.waveSec >= info.strongSec * 1.05) {
        state.waveTimer = null;
        runBtn.textContent = "Tekrar Başlat";
        return;
      }
      state.waveTimer = requestAnimationFrame(tick);
    }
    runBtn.textContent = "Çalışıyor…";
    state.waveTimer = requestAnimationFrame(tick);
  }

  eqSel.addEventListener("change", () => { stopWave(); state.waveEventId = eqSel.value; state.waveSec = 0; runBtn.textContent = "Dalgayı ve Sesi Başlat"; updateMsg(); draw(); });
  citySel.addEventListener("change", () => { stopWave(); state.waveCityId = citySel.value; state.waveSec = 0; runBtn.textContent = "Dalgayı ve Sesi Başlat"; updateMsg(); draw(); });
  soundBtn.addEventListener("click", () => {
    state.waveSound = !state.waveSound;
    soundBtn.classList.toggle("is-active", state.waveSound);
    soundBtn.textContent = state.waveSound ? "Ses: Açık" : "Ses: Kapalı";
  });
  runBtn.addEventListener("click", start);

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Deprem olduktan sonra iki dalga nasıl yarışır?" }),
      el("p", { text: "Hafif dalga (P) hızlı gelir ve az sallar; cihazlar bunu ilk duyup uyarı verir. Güçlü dalga (S) daha yavaş gelir ama asıl sarsıntıyı yapar." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "grid-2" }, [
        el("label", { class: "field" }, ["Deprem seç", eqSel]),
        el("label", { class: "field" }, ["Şehir seç", citySel])
      ]),
      el("div", { class: "row" }, [runBtn, soundBtn]),
      canvas,
      msg,
      el("div", { class: "legend" }, [
        el("span", {}, [el("span", { class: "dot", style: "background:#6fd3cc;" }), "Hafif dalga (P): tiz uyarı sesi (260 Hz)"]),
        el("span", {}, [el("span", { class: "dot", style: "background:#f5c26b;" }), "Güçlü dalga (S): tok sarsıntı sesi (68 Hz)"])
      ])
    ])
  );

  updateMsg();
  draw();
}

/* ---------- 5) HAKKINDA ---------- */
function renderAboutTab(root) {
  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "TELLURIC’in 3 parçası ve amacı." }),
      el("p", { text: "Her bölüm tek bir soruya net cevap verir." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "qa" }, [
        el("h3", { text: "STRATA — Gruplama" }),
        el("p", { text: "Birbirine yakın zamanda ve yakın mesafede olan depremleri aynı renge boyayarak kümeleri görünür kılar." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "ORBIT — Yoğunluk Modeli" }),
        el("p", { text: "Geçmiş depremlerin oluşturduğu yoğunluk haritasının, hiç görmediği yeni depremleri rastgele seçime göre kaç kat iyi açıkladığını ölçer." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "APERTURE — 8 Sensör Planı" }),
        el("p", { text: "Sınırlı bütçeyle 8 sensörü tek yere yığmak yerine dünyaya dağıtarak en çok yeni depremi yakalamaya çalışır." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "Depremi önceden tahmin eder mi?" }),
        el("p", { text: "Hayır. Kimse bir depremin ne zaman olacağını önceden bilemez. Dalga Hızı bölümü ise deprem başladıktan sonra iki dalga arasındaki hazırlık süresini anlatır." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "Kaynak Kod ve Veriler" }),
        el("p", { text: "Tüm kayıtlar resmi açık deprem kataloglarından alınır ve doğrulanır." }),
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

async function init() {
  document.querySelectorAll(".tab").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
  const hash = (location.hash || "").replace("#", "");
  if (["harita", "orbit", "sensor", "dalga", "hakkinda"].includes(hash)) {
    state.tab = hash;
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === hash));
  }

  const [catRes, mapRes, grpRes, o1Res, o2Res, senRes] = await Promise.allSettled([
    fetch("./static-api/catalog.json").then((r) => r.json()),
    fetch("./static-api/map_world.json").then((r) => r.json()),
    fetch("./static-api/strata_balanced.json").then((r) => r.json()),
    fetch("./static-api/orbit_group_origin.json").then((r) => r.json()),
    fetch("./static-api/orbit_group_revision_filtered.json").then((r) => r.json()),
    fetch("./static-api/aperture_group_k8_r250.json").then((r) => r.json())
  ]);

  if (catRes.status === "fulfilled") data.events = catRes.value?.data?.events || [];
  if (mapRes.status === "fulfilled") data.worldMap = mapRes.value?.data || null;
  if (grpRes.status === "fulfilled") data.groups = grpRes.value?.data || null;
  if (o1Res.status === "fulfilled") data.orbitOrigin = o1Res.value?.data || null;
  if (o2Res.status === "fulfilled") data.orbitFiltered = o2Res.value?.data || null;
  if (senRes.status === "fulfilled") data.sensors = senRes.value?.data || null;

  render();
}

init();
