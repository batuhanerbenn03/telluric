/**
 * TELLURIC — Analiz Laboratuvarı (#/explore)
 * Clean collapsible accordion workbench featuring:
 *   - Hero (open by default): P/S Early-Warning Horizon Simulator with earthquake picker,
 *     city picker, crustal velocity model selector & instrument latency control.
 *   - Collapsible <details> modules (01–08) keeping the page compact, scannable, and zero-clutter.
 */
import {
  createElement,
  formatDistanceKm,
  formatInteger,
  formatMagnitude,
  formatPercent,
  haversineKm
} from "../format.js";
import { runAperture } from "../api.js";

const CITIES = [
  { id: "izmir", name: "İzmir", lat: 38.4237, lon: 27.1428 },
  { id: "istanbul", name: "İstanbul", lat: 41.0082, lon: 28.9784 },
  { id: "ankara", name: "Ankara", lat: 39.9334, lon: 32.8597 },
  { id: "tokyo", name: "Tokyo", lat: 35.6762, lon: 139.6503 },
  { id: "sf", name: "San Francisco", lat: 37.7749, lon: -122.4194 },
  { id: "santiago", name: "Santiago", lat: -33.4489, lon: -70.6693 }
];

const VELOCITY_MODELS = [
  { id: "crust", label: "Standart Üst Kabuk (Vp 6,0 · Vs 3,5 km/s)", vp: 6.0, vs: 3.5 },
  { id: "basin", label: "Alüvyon / Yumuşak Zemin (Vp 4,5 · Vs 2,4 km/s)", vp: 4.5, vs: 2.4 },
  { id: "rock", label: "Sert Kaya / Litosfer (Vp 7,0 · Vs 4,1 km/s)", vp: 7.0, vs: 4.1 }
];

const LATENCY_PRESETS = [
  { id: "2", label: "Hızlı İstasyon (2 s gecikme)", sec: 2 },
  { id: "5", label: "Standart Ağ (5 s gecikme)", sec: 5 },
  { id: "10", label: "Geniş Aralık Ağ (10 s gecikme)", sec: 10 }
];

const REGIONS = [
  { id: "tr", name: "Türkiye / Doğu Akdeniz", latMin: 34, latMax: 43, lonMin: 24, lonMax: 45 },
  { id: "jp", name: "Japonya Çukuru", latMin: 30, latMax: 46, lonMin: 129, lonMax: 146 },
  { id: "cl", name: "Şili / And Kuşağı", latMin: -56, latMax: -17, lonMin: -76, lonMax: -66 },
  { id: "id", name: "Endonezya / Sunda Yayı", latMin: -11, latMax: 6, lonMin: 95, lonMax: 141 }
];

const PLATE_LINES = [
  [[140, 35], [145, 45], [160, 52], [178, 52]],
  [[-175, 52], [-155, 58], [-135, 56], [-125, 46], [-122, 36], [-115, 28], [-105, 18], [-88, 12], [-78, 2], [-72, -18], [-72, -38], [-75, -55]],
  [[120, 22], [126, 12], [128, 0], [116, -8], [104, -6], [94, 4], [92, 16]],
  [[150, -10], [168, -16], [178, -22], [175, -40], [166, -48]],
  [[-30, 68], [-28, 50], [-32, 32], [-42, 12], [-14, -6], [-14, -30], [-16, -54]],
  [[-10, 36], [14, 38], [26, 36], [36, 37], [46, 34], [62, 26], [78, 30], [92, 26], [100, 18]]
];

function proj(lon, lat, w, h) {
  return { x: ((lon + 180) / 360) * w, y: ((90 - lat) / 180) * h };
}
function seismicEnergyJ(mag) { return Math.pow(10, 1.5 * mag + 4.8); }
function seismicMomentNm(mag) { return Math.pow(10, 1.5 * mag + 9.1); }
function formatSci(val) {
  if (!Number.isFinite(val) || val <= 0) return "—";
  const exp = Math.floor(Math.log10(val));
  return `${(val / Math.pow(10, exp)).toFixed(2).replace(".", ",")} × 10^${exp}`;
}

function makeFold(title, meta, content, open = false, onOpen = null) {
  const d = createElement("details", { className: "pg-fold", ...(open ? { open: true } : {}) }, [
    createElement("summary", { className: "pg-fold-sum" }, [
      createElement("span", { className: "pg-fold-title", textContent: title }),
      createElement("span", { className: "pg-fold-meta mono", textContent: meta || "" })
    ]),
    createElement("div", { className: "pg-fold-body" }, [content])
  ]);
  if (onOpen) d.addEventListener("toggle", () => { if (d.open) onOpen(); });
  return d;
}

function computeGutenbergRichter(events, mc = 4.5) {
  const sample = events.filter((e) => (e.mag ?? 0) >= mc);
  const n = sample.length;
  if (n < 5) return null;
  const meanM = sample.reduce((s, e) => s + Number(e.mag), 0) / n;
  const bValue = Math.log10(Math.E) / Math.max(0.05, meanM - (mc - 0.05));
  const aValue = Math.log10(n) + bValue * mc;
  const bins = [];
  for (let m = mc; m <= 7.8; m += 0.25) {
    const cum = sample.filter((e) => Number(e.mag) >= m).length;
    if (cum > 0) bins.push({ m: Number(m.toFixed(2)), cum, logN: Math.log10(cum) });
  }
  return { mc, n, meanM, bValue, aValue, bins };
}

function drawBaseMap(ctx, worldMap, w, h, showPlates) {
  ctx.fillStyle = "#0B1613";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(150, 185, 170, 0.09)";
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * h;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.fillStyle = "rgba(28, 54, 46, 0.90)";
  ctx.strokeStyle = "rgba(120, 200, 165, 0.22)";
  ctx.lineWidth = 0.8;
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
  if (showPlates) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 176, 108, 0.62)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    for (const line of PLATE_LINES) {
      ctx.beginPath();
      for (let i = 0; i < line.length; i++) {
        const p = proj(line[i][0], line[i][1], w, h);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

let cleanupFn = null;

export async function mount(container, state) {
  unmount();

  const events = [...(Array.isArray(state.catalog?.events) ? state.catalog.events : [])]
    .sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  const worldMap = state.worldMap || null;
  const minT = events[0]?.time_ms || 0;
  const maxT = events[events.length - 1]?.time_ms || 1;
  const midT = minT + (maxT - minT) * 0.5;
  const testEvents = events.slice(Math.floor(events.length * 0.88));
  const totalEnergy = events.reduce((s, e) => s + seismicEnergyJ(Number(e.mag ?? 4.5)), 0) || 1;
  const maxEv = [...events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0))[0];
  const gr = computeGutenbergRichter(events, 4.5);

  const shallowCount = events.filter((e) => (e.depth_km ?? 0) <= 70).length;
  const interCount = events.filter((e) => (e.depth_km ?? 0) > 70 && (e.depth_km ?? 0) <= 300).length;
  const deepCount = events.filter((e) => (e.depth_km ?? 0) > 300).length;

  // Header
  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: "TELLURIC · ANALİZ LABORATUVARI" }),
      createElement("h1", { className: "view-title", textContent: "Erken uyarı ufku ve nicel sismoloji." }),
      createElement("p", {
        className: "view-lead",
        textContent: "Üstte interaktif P/S dalga simülatörü açık gelir; tüm diğer bilimsel modüller yer kaplamaması için açılır-kapanır liste halindedir."
      })
    ]),
    createElement("div", { className: "row", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("button", { type: "button", className: "btn btn-primary", textContent: "JSON Özet İndir", onClick: () => downloadSummaryJson() }),
      createElement("button", { type: "button", className: "btn", textContent: "PDF / Yazdır", onClick: () => window.print() })
    ])
  ]);

  // ==== HERO MODULE (OPEN): P/S Early-Warning Horizon Simulator ====
  const psCanvas = createElement("canvas", { className: "pg-mini-canvas", role: "img", "aria-label": "P ve S dalgası erken uyarı ufku simülatörü" });
  const psSummary = createElement("div", { className: "pg-highlight mono" });
  const psPlayBtn = createElement("button", { type: "button", className: "btn btn-sm btn-primary", textContent: "Dalgayı Başlat" });

  // Curated real earthquake selector: top 12 largest + latest 8 unique
  const quakeChoices = [];
  const seen = new Set();
  for (const e of [...events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0)).slice(0, 12)) {
    if (!seen.has(e.id)) { seen.add(e.id); quakeChoices.push(e); }
  }
  for (const e of [...events].sort((a, b) => (b.time_ms ?? 0) - (a.time_ms ?? 0)).slice(0, 8)) {
    if (!seen.has(e.id)) { seen.add(e.id); quakeChoices.push(e); }
  }

  let psSource = quakeChoices[0] || maxEv || events[events.length - 1];
  let psTarget = CITIES[0];
  let psModel = VELOCITY_MODELS[0];
  let psLatency = LATENCY_PRESETS[1].sec;
  let psRunning = false;
  let psRaf = null;
  let psT = 0;

  const eqSelect = createElement("select", { className: "pg-select", "aria-label": "Deprem seç" },
    quakeChoices.map((e) => createElement("option", { value: e.id, textContent: `${formatMagnitude(e.mag)} · ${e.place || e.id}` }))
  );
  const citySelect = createElement("select", { className: "pg-select", "aria-label": "Hedef şehir seç" },
    CITIES.map((c) => createElement("option", { value: c.id, textContent: c.name }))
  );
  const modelSelect = createElement("select", { className: "pg-select", "aria-label": "Kabuk hız modeli seç" },
    VELOCITY_MODELS.map((m) => createElement("option", { value: m.id, textContent: m.label }))
  );
  const latSelect = createElement("select", { className: "pg-select", "aria-label": "Alet ve ağ gecikmesi seç" },
    LATENCY_PRESETS.map((l) => createElement("option", { value: l.id, textContent: l.label }))
  );
  latSelect.value = "5";

  function getPsMetrics() {
    if (!psSource) return null;
    const d = Math.max(1, haversineKm(psSource.lat, psSource.lon, psTarget.lat, psTarget.lon) || 1);
    const tP = d / psModel.vp;
    const tS = d / psModel.vs;
    const rawWarn = Math.max(0, tS - tP);
    const netWarn = Math.max(0, rawWarn - psLatency);
    const blindRadiusKm = Math.max(20, (psLatency * psModel.vp * psModel.vs) / Math.max(0.1, psModel.vp - psModel.vs));
    const blindZone = d <= blindRadiusKm;
    return { d, tP, tS, rawWarn, netWarn, blindRadiusKm, blindZone };
  }

  function updatePsText() {
    const m = getPsMetrics();
    if (!m) { psSummary.textContent = "Veri bekleniyor…"; return; }
    psSummary.textContent = m.blindZone
      ? `KÖR BÖLGE (≤${Math.round(m.blindRadiusKm)} km) · ${psTarget.name}: ${formatDistanceKm(m.d, 1)} · t_P=${m.tP.toFixed(1)}s · t_S=${m.tS.toFixed(1)}s · Net uyarı: 0,0 s`
      : `${psTarget.name} (${formatDistanceKm(m.d, 0)}) · t_P: ${m.tP.toFixed(1)}s · t_S: ${m.tS.toFixed(1)}s · Ham (S−P): +${m.rawWarn.toFixed(1)}s · Net Uyarı: +${m.netWarn.toFixed(1)}s`;
  }

  function drawPsFrame() {
    const m = getPsMetrics();
    const r = psCanvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(r.width || 900));
    const h = 236;
    psCanvas.width = w; psCanvas.height = h;
    const ctx = psCanvas.getContext("2d");
    ctx.fillStyle = "#081210"; ctx.fillRect(0, 0, w, h);
    if (!m) return;

    const padX = 56, lineY = 104, startX = padX, endX = w - padX;
    const spanPx = Math.max(120, endX - startX);
    const pxPerKm = spanPx / m.d;

    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(startX, lineY); ctx.lineTo(endX, lineY); ctx.stroke();

    // Dynamic blind-zone ring based on chosen velocity model + instrument latency
    const bzPx = Math.min(spanPx * 0.35, m.blindRadiusKm * pxPerKm);
    ctx.fillStyle = "rgba(255, 134, 134, 0.14)";
    ctx.beginPath(); ctx.arc(startX, lineY, Math.max(10, bzPx), 0, Math.PI * 2); ctx.fill();

    const rP = Math.min(m.d * 1.15, psT * psModel.vp) * pxPerKm;
    const rS = Math.min(m.d * 1.15, psT * psModel.vs) * pxPerKm;
    if (rP > 2) {
      ctx.strokeStyle = "#76DBD4"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(startX, lineY, rP, 0, Math.PI * 2); ctx.stroke();
    }
    if (rS > 2) {
      ctx.strokeStyle = "#FFB76C"; ctx.lineWidth = 2.6;
      ctx.fillStyle = "rgba(255, 183, 108, 0.08)";
      ctx.beginPath(); ctx.arc(startX, lineY, rS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.fillStyle = "#FF8686"; ctx.beginPath(); ctx.arc(startX, lineY, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFE082"; ctx.beginPath(); ctx.arc(endX, lineY, 5.5, 0, Math.PI * 2); ctx.fill();

    ctx.font = "600 11px ui-monospace, monospace"; ctx.fillStyle = "#F3F6EE";
    ctx.fillText(`Odak (${formatMagnitude(psSource.mag)})`, startX - 10, lineY - 22);
    ctx.textAlign = "right";
    ctx.fillText(`${psTarget.name} · ${formatDistanceKm(m.d, 0)}`, endX + 10, lineY - 22);
    ctx.textAlign = "left";

    // Synchronized seismogram
    const sigY = 188, maxSigT = m.tS * 1.18;
    ctx.strokeStyle = "rgba(255,255,255,0.10)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(startX, sigY); ctx.lineTo(endX, sigY); ctx.stroke();
    ctx.strokeStyle = "#B4F797"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    const samples = 180;
    const drawUntil = psRunning || psT > 0 ? Math.min(maxSigT, psT) : maxSigT;
    for (let i = 0; i <= samples; i++) {
      const tt = (i / samples) * maxSigT;
      if (tt > drawUntil) break;
      const x = startX + (tt / maxSigT) * spanPx;
      let amp = 0;
      if (tt >= m.tP && tt < m.tS) amp = Math.sin((tt - m.tP) * 9) * 8 * Math.exp(-(tt - m.tP) / Math.max(8, m.rawWarn));
      else if (tt >= m.tS) amp = Math.sin((tt - m.tS) * 14) * 24 * Math.exp(-(tt - m.tS) / Math.max(12, m.tS * 0.16));
      if (i === 0) ctx.moveTo(x, sigY - amp); else ctx.lineTo(x, sigY - amp);
    }
    ctx.stroke();

    const pX = startX + (m.tP / maxSigT) * spanPx;
    const sX = startX + (m.tS / maxSigT) * spanPx;
    ctx.fillStyle = "#76DBD4"; ctx.fillText(`P (${m.tP.toFixed(0)}s)`, pX - 18, sigY + 24);
    ctx.fillStyle = "#FFB76C"; ctx.fillText(`S (${m.tS.toFixed(0)}s)`, sX - 18, sigY + 24);
  }

  function stepPs() {
    if (!psRunning) return;
    const m = getPsMetrics();
    if (!m) return;
    psT += 0.016 * Math.max(m.tS / 5.5, 4);
    drawPsFrame();
    if (psT >= m.tS * 1.18) { psRunning = false; psPlayBtn.textContent = "Tekrar Başlat"; return; }
    psRaf = requestAnimationFrame(stepPs);
  }

  function resetPs() {
    psT = 0; psRunning = false; psPlayBtn.textContent = "Dalgayı Başlat";
    updatePsText(); drawPsFrame();
  }
  eqSelect.addEventListener("change", () => { psSource = quakeChoices.find((e) => e.id === eqSelect.value) || psSource; resetPs(); });
  citySelect.addEventListener("change", () => { psTarget = CITIES.find((c) => c.id === citySelect.value) || psTarget; resetPs(); });
  modelSelect.addEventListener("change", () => { psModel = VELOCITY_MODELS.find((m) => m.id === modelSelect.value) || psModel; resetPs(); });
  latSelect.addEventListener("change", () => { psLatency = Number(latSelect.value); resetPs(); });
  psPlayBtn.addEventListener("click", () => {
    psT = 0; psRunning = true; psPlayBtn.textContent = "Çalışıyor…";
    if (psRaf) cancelAnimationFrame(psRaf);
    psRaf = requestAnimationFrame(stepPs);
  });

  const psControls = createElement("div", { className: "pg-ctrl-grid" }, [
    createElement("label", { className: "pg-field" }, [createElement("span", { textContent: "Kaynak Deprem" }), eqSelect]),
    createElement("label", { className: "pg-field" }, [createElement("span", { textContent: "Hedef Şehir" }), citySelect]),
    createElement("label", { className: "pg-field" }, [createElement("span", { textContent: "Yer / Hız Modeli" }), modelSelect]),
    createElement("label", { className: "pg-field" }, [createElement("span", { textContent: "Alet & Ağ Gecikmesi" }), latSelect])
  ]);

  const psHero = createElement("section", { className: "panel stack", style: "gap:12px;" }, [
    createElement("div", { className: "row-between", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("span", { className: "panel-label", textContent: "P / S DALGASI ERKEN UYARI UFKU SİMÜLATÖRÜ" }),
      psPlayBtn
    ]),
    psControls,
    psSummary,
    psCanvas
  ]);

  // ==== COLLAPSIBLE SCIENTIFIC MODULES (01–07) ====
  let showPlates = true, showSensors = true, algoPins = [], algoTotal = testEvents.length || 1;
  let droppedSensors = 0, timeCutoff = 1.0, curtainPct = 50, playing = false, playTimer = null;

  const mapCanvas = createElement("canvas", { className: "pg-map-canvas", role: "img", "aria-label": "Zamansal ve tektonik harita" });
  const statusLine = createElement("div", { className: "pg-score-line", textContent: "Ağ dayanıklılığı verisi yükleniyor…" });
  const timeLabel = createElement("span", { className: "mono", textContent: `30 gün (${events.length} kayıt)` });
  const playBtn = createElement("button", { type: "button", className: "btn btn-sm btn-primary", textContent: "Oynat" });
  const plateBtn = createElement("button", { type: "button", className: "btn btn-sm", textContent: "Levha Sınırları: Açık" });
  const sensorBtn = createElement("button", { type: "button", className: "btn btn-sm", textContent: "Sensör Ağı: Açık" });
  const timeSlider = createElement("input", { type: "range", min: "0.05", max: "1", step: "0.02", value: "1", className: "pg-range" });
  const curtainSlider = createElement("input", { type: "range", min: "0", max: "100", step: "1", value: "50", className: "pg-range" });

  function countCovered(pins, radiusKm = 250) {
    let c = 0;
    for (const ev of testEvents) for (const pin of pins) if (haversineKm(ev.lat, ev.lon, pin.lat, pin.lon) <= radiusKm) { c++; break; }
    return c;
  }
  function updateResilienceLine() {
    if (!algoPins.length) return;
    const active = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
    const full = countCovered(algoPins), act = countCovered(active);
    const drop = full > 0 ? ((full - act) / full) * 100 : 0;
    statusLine.textContent = droppedSensors === 0
      ? `Nominal Ağ (${active.length}/${algoPins.length}): ${act}/${algoTotal} (${formatPercent(act / Math.max(1, algoTotal), 1)})`
      : `N−${droppedSensors} Arıza (${active.length} aktif): ${act}/${algoTotal} (%${drop.toFixed(1).replace(".", ",")} kayıp)`;
  }
  function drawMainMap() {
    const rect = mapCanvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 900)), h = Math.max(220, Math.round(rect.height || 370));
    mapCanvas.width = w; mapCanvas.height = h;
    const ctx = mapCanvas.getContext("2d");
    drawBaseMap(ctx, worldMap, w, h, showPlates);
    const splitX = (curtainPct / 100) * w, cutoffMs = minT + (maxT - minT) * timeCutoff;
    for (const ev of events) {
      if ((ev.time_ms || 0) > cutoffMs) continue;
      const p = proj(ev.lon, ev.lat, w, h), is2 = (ev.time_ms || 0) >= midT;
      if (curtainPct > 0 && curtainPct < 100 && ((p.x < splitX && is2) || (p.x >= splitX && !is2))) continue;
      ctx.fillStyle = is2 ? "rgba(180,247,151,0.84)" : "rgba(118,219,212,0.72)";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, (Number(ev.mag ?? 4.5) - 3.6) * 2), 0, Math.PI * 2); ctx.fill();
    }
    if (showSensors && algoPins.length) {
      const active = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
      for (let i = 0; i < active.length; i++) {
        const p = proj(active[i].lon, active[i].lat, w, h);
        ctx.fillStyle = "rgba(180,247,151,0.14)"; ctx.strokeStyle = "#B4F797"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
  timeSlider.addEventListener("input", () => { timeCutoff = Number(timeSlider.value); drawMainMap(); });
  curtainSlider.addEventListener("input", () => { curtainPct = Number(curtainSlider.value); drawMainMap(); });
  playBtn.addEventListener("click", () => {
    playing = !playing; playBtn.textContent = playing ? "Durdur" : "Oynat";
    if (playing) {
      if (timeCutoff >= 0.99) timeCutoff = 0.05;
      playTimer = setInterval(() => {
        timeCutoff = Math.min(1, timeCutoff + 0.03); timeSlider.value = String(timeCutoff);
        timeLabel.textContent = `${Math.max(1, Math.round(timeCutoff * 30))}. gün`; drawMainMap();
        if (timeCutoff >= 1) { playing = false; playBtn.textContent = "Oynat"; clearInterval(playTimer); }
      }, 130);
    } else clearInterval(playTimer);
  });
  plateBtn.addEventListener("click", () => { showPlates = !showPlates; plateBtn.textContent = `Levha Sınırları: ${showPlates ? "Açık" : "Kapalı"}`; drawMainMap(); });
  sensorBtn.addEventListener("click", () => { showSensors = !showSensors; sensorBtn.textContent = `Sensör Ağı: ${showSensors ? "Açık" : "Kapalı"}`; drawMainMap(); });

  const foldMap = makeFold(
    "01 · Zamansal Oynatma, Levha Sınırları & N−k Ağ Dayanıklılığı",
    `${events.length} kayıt`,
    createElement("div", { className: "stack", style: "gap:10px;" }, [
      createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, [
        playBtn, plateBtn, sensorBtn,
        ...[0, 1, 2].map((d) => createElement("button", {
          type: "button", className: "btn btn-sm", textContent: d === 0 ? "Nominal (N)" : `N−${d}`,
          onClick: () => { droppedSensors = d; updateResilienceLine(); drawMainMap(); }
        }))
      ]),
      createElement("div", { className: "pg-score-banner" }, [statusLine]),
      mapCanvas,
      createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Zaman:" }), timeSlider, timeLabel]),
      createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Perde:" }), curtainSlider])
    ]),
    false,
    () => drawMainMap()
  );

  // 02 Gutenberg-Richter
  const grCanvas = createElement("canvas", { className: "pg-mini-canvas" });
  function drawGR() {
    if (!gr) return;
    const w = Math.max(260, Math.round(grCanvas.getBoundingClientRect().width || 700)), h = 200;
    grCanvas.width = w; grCanvas.height = h;
    const ctx = grCanvas.getContext("2d");
    ctx.fillStyle = "#0B1613"; ctx.fillRect(0, 0, w, h);
    const padL = 42, padR = 16, padT = 18, padB = 28, pw = w - padL - padR, ph = h - padT - padB;
    const maxLog = Math.max(2.8, Math.log10(gr.n) + 0.15);
    ctx.strokeStyle = "#76DBD4"; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(padL, padT + ph - ((gr.aValue - gr.bValue * gr.mc) / maxLog) * ph);
    ctx.lineTo(padL + pw, padT + ph - ((gr.aValue - gr.bValue * 7.8) / maxLog) * ph);
    ctx.stroke();
    ctx.fillStyle = "#B4F797";
    for (const pt of gr.bins) {
      ctx.beginPath();
      ctx.arc(padL + ((pt.m - gr.mc) / (7.8 - gr.mc)) * pw, padT + ph - (pt.logN / maxLog) * ph, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const foldGR = makeFold("02 · Gutenberg-Richter Frekans-Büyüklük Yasası", gr ? `b = ${gr.bValue.toFixed(2).replace(".", ",")}` : "—", grCanvas, false, drawGR);

  // 03 Seismic Moment & Energy
  const energyOut = createElement("div", { className: "pg-highlight mono" });
  const magASl = createElement("input", { type: "range", min: "4.5", max: "7.5", step: "0.1", value: "5.0", className: "pg-range" });
  const magBSl = createElement("input", { type: "range", min: "4.5", max: "8.5", step: "0.1", value: "7.4", className: "pg-range" });
  function updateEnergy() {
    const big = Math.max(Number(magASl.value), Number(magBSl.value));
    const small = Math.min(Number(magASl.value), Number(magBSl.value));
    energyOut.textContent = `M ${big.toFixed(1)} vs M ${small.toFixed(1)} → ${formatInteger(Math.round(seismicEnergyJ(big) / seismicEnergyJ(small)))}× enerji · E_s = ${formatSci(seismicEnergyJ(big))} J · M₀ = ${formatSci(seismicMomentNm(big))} N·m`;
  }
  magASl.addEventListener("input", updateEnergy); magBSl.addEventListener("input", updateEnergy); updateEnergy();
  const foldEnergy = makeFold("03 · Sismik Moment (M₀) ve Enerji (E_s) Hesaplayıcı", formatSci(totalEnergy) + " J", createElement("div", { className: "stack", style: "gap:8px;" }, [
    createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Referans Mw:" }), magASl]),
    createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Kıyas Mw:" }), magBSl]),
    energyOut
  ]));

  // 04 Wadati-Benioff Depth Cross-Section
  const depthCanvas = createElement("canvas", { className: "pg-mini-canvas" });
  function drawDepthSection() {
    const w = Math.max(260, Math.round(depthCanvas.getBoundingClientRect().width || 700)), h = 200;
    depthCanvas.width = w; depthCanvas.height = h;
    const ctx = depthCanvas.getContext("2d");
    ctx.fillStyle = "#0B1613"; ctx.fillRect(0, 0, w, h);
    for (const ev of events) {
      const x = 36 + ((ev.lon + 180) / 360) * (w - 46);
      const y = 16 + (Math.min(700, Math.max(0, ev.depth_km ?? 10)) / 700) * (h - 32);
      ctx.fillStyle = (ev.depth_km ?? 10) <= 70 ? "rgba(180,247,151,0.82)" : (ev.depth_km ?? 10) <= 300 ? "rgba(118,219,212,0.82)" : "rgba(255,183,108,0.88)";
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  const foldDepth = makeFold("04 · Wadati-Benioff Derinlik Kesiti (0–700 km)", `${shallowCount}/${interCount}/${deepCount}`, depthCanvas, false, drawDepthSection);

  // 05 Omori Aftershocks
  const aftershocks = maxEv
    ? events.filter((e) => e.id !== maxEv.id && e.time_ms > maxEv.time_ms && haversineKm(e.lat, e.lon, maxEv.lat, maxEv.lon) <= 350)
    : [];
  const foldOmori = makeFold("05 · Omori Artçı Şok Dizisi", `${aftershocks.length} takip kaydı`, createElement("p", {
    className: "muted", style: "margin:0;font-size:0.88rem;",
    textContent: maxEv ? `Ana şok: ${maxEv.place || maxEv.id} (${formatMagnitude(maxEv.mag)}) sonrası 350 km çevresinde ${aftershocks.length} takip depremi kaydedildi.` : "Veri yok."
  }));

  // 06 Regional Matrix
  const regionTable = createElement("table", { className: "data-table" }, [
    createElement("thead", {}, [createElement("tr", {}, [
      createElement("th", { textContent: "Bölge" }), createElement("th", { textContent: "Kayıt" }),
      createElement("th", { textContent: "M_max" }), createElement("th", { textContent: "Ort. Derinlik" }),
      createElement("th", { textContent: "Enerji Payı" })
    ])]),
    createElement("tbody", {}, REGIONS.map((reg) => {
      const inside = events.filter((e) => e.lat >= reg.latMin && e.lat <= reg.latMax && e.lon >= reg.lonMin && e.lon <= reg.lonMax);
      const maxM = inside.reduce((m, e) => Math.max(m, e.mag ?? 0), 0);
      const avgD = inside.length ? inside.reduce((s, e) => s + (e.depth_km ?? 0), 0) / inside.length : 0;
      const eShare = inside.reduce((s, e) => s + seismicEnergyJ(Number(e.mag ?? 4.5)), 0) / totalEnergy;
      return createElement("tr", {}, [
        createElement("td", { textContent: reg.name }), createElement("td", { className: "mono", textContent: formatInteger(inside.length) }),
        createElement("td", { className: "mono", textContent: inside.length ? `M ${maxM.toFixed(1)}` : "—" }),
        createElement("td", { className: "mono", textContent: inside.length ? `${Math.round(avgD)} km` : "—" }),
        createElement("td", { className: "mono", textContent: formatPercent(eShare, 1) })
      ]);
    }))
  ]);
  const foldRegion = makeFold("06 · Bölgesel Sismisite Matrisi", "4 bölge", regionTable);

  // 07 Reproducible Python Script
  const pySnippet = [
    "import json, math, urllib.request",
    'url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson"',
    'data = json.loads(urllib.request.urlopen(url).read())["features"]',
    'mags = [f["properties"]["mag"] for f in data if (f["properties"]["mag"] or 0) >= 4.5]',
    "b_mle = math.log10(math.e) / (sum(mags)/len(mags) - 4.45)",
    'print(f"n={len(mags)}, Aki MLE b-value={b_mle:.3f}")'
  ].join("\n");
  const foldPy = makeFold("07 · Yeniden Üretilebilir Python Kodu", "USGS canlı", createElement("div", { className: "stack", style: "gap:8px;" }, [
    createElement("button", { type: "button", className: "btn btn-sm", style: "align-self:flex-start;", textContent: "Kodu Kopyala", onClick: (e) => {
      navigator.clipboard?.writeText(pySnippet); e.currentTarget.textContent = "Kopyalandı";
    } }),
    createElement("pre", { className: "pg-code", textContent: pySnippet })
  ]));

  function downloadSummaryJson() {
    const payload = {
      project: "TELLURIC Analiz Laboratuvarı",
      event_count: events.length,
      early_warning_config: { earthquake_id: psSource?.id, city: psTarget.name, model: psModel.id, latency_sec: psLatency, metrics: getPsMetrics() },
      gutenberg_richter: gr ? { mc: gr.mc, b_mle: Number(gr.bValue.toFixed(4)), a_value: Number(gr.aValue.toFixed(4)) } : null
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "telluric-analiz-ozeti.json"; a.click();
    URL.revokeObjectURL(a.href);
  }

  const foldsList = createElement("div", { className: "stack", style: "gap:8px;" }, [
    foldMap, foldGR, foldEnergy, foldDepth, foldOmori, foldRegion, foldPy
  ]);

  container.replaceChildren(header, psHero, foldsList);
  updatePsText();

  runAperture({ budget: 8, radius_km: 250, target_mode: "group" })
    .then((r) => { algoPins = r?.data?.greedy?.selected || []; algoTotal = r?.data?.greedy?.test_total ?? testEvents.length; updateResilienceLine(); })
    .catch(() => updateResilienceLine());

  requestAnimationFrame(() => drawPsFrame());
  const onResize = () => { drawPsFrame(); if (foldMap.open) drawMainMap(); if (foldGR.open) drawGR(); if (foldDepth.open) drawDepthSection(); };
  window.addEventListener("resize", onResize);

  cleanupFn = () => {
    clearInterval(playTimer);
    if (psRaf) cancelAnimationFrame(psRaf);
    window.removeEventListener("resize", onResize);
  };
}

export function unmount() {
  if (cleanupFn) { cleanupFn(); cleanupFn = null; }
}
