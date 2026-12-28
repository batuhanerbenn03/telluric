/**
 * TELLURIC — Analiz Laboratuvarı (#/explore)
 * Official quantitative seismology workbench computed live on the 488 verified USGS M4.5+ records:
 *   1. Zamansal Oynatma, Tektonik Levha Sınırları ve Ağ Dayanıklılığı (N-1 / N-2 sensör kaybı)
 *   2. Gutenberg-Richter Frekans-Büyüklük Yasası (log10 N = a - bM, Aki MLE b-değeri grafiği)
 *   3. Sismik Moment (M₀, Kanamori 1977) ve Yayınlanan Enerji (E_s) Hesaplayıcı
 *   4. Derinlik Profili (Wadati-Benioff 0–700 km kesiti & Sığ/Orta/Derin sınıflaması)
 *   5. Omori Artçı Şok Zaman Serisi (ana şok sonrası 350 km içi takip kayıtları)
 *   6. Bölgesel Sismisite Matrisi & Referans Şehir Jeodezik Mesafesi
 *   7. Yeniden Üretilebilirlik: PDF Rapor, JSON Özet ve Python/NumPy Kodu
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

function seismicEnergyJ(mag) {
  return Math.pow(10, 1.5 * mag + 4.8);
}

function seismicMomentNm(mag) {
  return Math.pow(10, 1.5 * mag + 9.1);
}

function formatSci(val) {
  if (!Number.isFinite(val) || val <= 0) return "—";
  const exp = Math.floor(Math.log10(val));
  const mant = val / Math.pow(10, exp);
  return `${mant.toFixed(2).replace(".", ",")} × 10^${exp}`;
}

function computeGutenbergRichter(events, mc = 4.5) {
  const sample = events.filter((e) => (e.mag ?? 0) >= mc);
  const n = sample.length;
  if (n < 5) return null;
  const meanM = sample.reduce((s, e) => s + Number(e.mag), 0) / n;
  const dm = 0.05;
  const bValue = Math.log10(Math.E) / Math.max(0.05, meanM - (mc - dm));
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
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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

  let showPlates = true;
  let showSensors = true;
  let algoPins = [];
  let algoTotal = testEvents.length || 1;
  let droppedSensors = 0;
  let timeCutoff = 1.0;
  let curtainPct = 50;
  let playing = false;
  let playTimer = null;
  let activeCity = CITIES[0];

  const gr = computeGutenbergRichter(events, 4.5);

  function countCovered(pins, radiusKm = 250) {
    if (!pins.length) return 0;
    let c = 0;
    for (const ev of testEvents) {
      for (const pin of pins) {
        if (haversineKm(ev.lat, ev.lon, pin.lat, pin.lon) <= radiusKm) { c++; break; }
      }
    }
    return c;
  }

  // ---- Header ----
  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: "TELLURIC · ANALİZ LABORATUVARI" }),
      createElement("h1", { className: "view-title", textContent: "Nicel sismoloji ve ağ dayanıklılığı." }),
      createElement("p", {
        className: "view-lead",
        textContent: "Doğrulanmış 488 gerçek USGS kaydı üzerinde Gutenberg-Richter dağılımı, sismik enerji ve moment hesabı, derinlik kesiti, Omori artçı analizi ve sensör ağı dayanıklılık testi."
      })
    ]),
    createElement("div", { className: "row", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("button", { type: "button", className: "btn btn-primary", textContent: "JSON Özet İndir", onClick: () => downloadSummaryJson() }),
      createElement("button", { type: "button", className: "btn", textContent: "Rapor Yazdır / PDF", onClick: () => window.print() }),
      createElement("button", { type: "button", className: "btn", textContent: "Bağlantıyı Kopyala", onClick: (e) => {
        navigator.clipboard?.writeText(location.href);
        e.currentTarget.textContent = "Kopyalandı";
        setTimeout(() => { e.target.textContent = "Bağlantıyı Kopyala"; }, 1800);
      } })
    ])
  ]);

  // ---- Top Scientific KPI Row ----
  const shallowCount = events.filter((e) => (e.depth_km ?? 0) <= 70).length;
  const interCount = events.filter((e) => (e.depth_km ?? 0) > 70 && (e.depth_km ?? 0) <= 300).length;
  const deepCount = events.filter((e) => (e.depth_km ?? 0) > 300).length;
  const maxEv = [...events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0))[0];

  const kpiStrip = createElement("section", { className: "kpi-grid", "aria-label": "Laboratuvar özet göstergeleri" }, [
    createElement("div", { className: "metric-card" }, [
      createElement("span", { className: "metric-label", textContent: "Gutenberg-Richter b-değeri" }),
      createElement("span", { className: "metric-value mono", textContent: gr ? gr.bValue.toFixed(2).replace(".", ",") : "—" }),
      createElement("span", { className: "metric-desc", textContent: "Aki MLE tahmini (Mc = 4,5)" })
    ]),
    createElement("div", { className: "metric-card" }, [
      createElement("span", { className: "metric-label", textContent: "Toplam Yayınlanan Enerji" }),
      createElement("span", { className: "metric-value mono", textContent: formatSci(totalEnergy) }),
      createElement("span", { className: "metric-desc", textContent: "Joule (Gutenberg-Richter E_s)" })
    ]),
    createElement("div", { className: "metric-card" }, [
      createElement("span", { className: "metric-label", textContent: "Derinlik Dağılımı" }),
      createElement("span", { className: "metric-value mono", textContent: `${shallowCount} / ${interCount} / ${deepCount}` }),
      createElement("span", { className: "metric-desc", textContent: "Sığ (≤70) · Orta · Derin (>300 km)" })
    ]),
    createElement("div", { className: "metric-card" }, [
      createElement("span", { className: "metric-label", textContent: "En Yüksek Büyüklük" }),
      createElement("span", { className: "metric-value mono", textContent: maxEv ? formatMagnitude(maxEv.mag, maxEv.mag_type) : "—" }),
      createElement("span", { className: "metric-desc", textContent: maxEv ? (maxEv.place || maxEv.id) : "—" })
    ])
  ]);

  // ---- 1) Temporal Replay + Tectonic Plates + Sensor Resilience (N-1 / N-2) ----
  const mapCanvas = createElement("canvas", { className: "pg-map-canvas", role: "img", "aria-label": "Zamansal ve tektonik gözlem haritası" });
  const statusLine = createElement("div", { className: "pg-score-line", textContent: "Ağ dayanıklılığı verisi yükleniyor…" });
  const timeLabel = createElement("span", { className: "mono", textContent: `30 gün (${events.length} kayıt)` });
  const playBtn = createElement("button", { type: "button", className: "btn btn-sm btn-primary", textContent: "Oynat" });
  const plateBtn = createElement("button", { type: "button", className: "btn btn-sm", textContent: "Levha Sınırları: Açık" });
  const sensorBtn = createElement("button", { type: "button", className: "btn btn-sm", textContent: "Sensör Ağı: Açık" });
  const timeSlider = createElement("input", { type: "range", min: "0.05", max: "1", step: "0.02", value: "1", className: "pg-range" });
  const curtainSlider = createElement("input", { type: "range", min: "0", max: "100", step: "1", value: "50", className: "pg-range" });

  function updateResilienceLine() {
    if (!algoPins.length) {
      statusLine.textContent = "APERTURE sensör ağı çözümleri bekleniyor…";
      return;
    }
    const active = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
    const fullCov = countCovered(algoPins);
    const activeCov = countCovered(active);
    const dropPct = fullCov > 0 ? ((fullCov - activeCov) / fullCov) * 100 : 0;
    statusLine.textContent = droppedSensors === 0
      ? `Nominal Ağ (${active.length}/${algoPins.length} aktif): ${activeCov}/${algoTotal} test kaydı kapsandı (${formatPercent(activeCov / Math.max(1, algoTotal), 1)}).`
      : `Arıza Senaryosu (N−${droppedSensors}, ${active.length} aktif): kapsama ${activeCov}/${algoTotal} (%${dropPct.toFixed(1).replace(".", ",")} göreceli kayıp).`;
  }

  function drawMainMap() {
    const rect = mapCanvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 900));
    const h = Math.max(220, Math.round(rect.height || 390));
    const dpr = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
    if (mapCanvas.width !== Math.round(w * dpr) || mapCanvas.height !== Math.round(h * dpr)) {
      mapCanvas.width = Math.round(w * dpr);
      mapCanvas.height = Math.round(h * dpr);
    }
    const ctx = mapCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBaseMap(ctx, worldMap, w, h, showPlates);

    const splitX = (curtainPct / 100) * w;
    const cutoffMs = minT + (maxT - minT) * timeCutoff;
    for (const ev of events) {
      if ((ev.time_ms || 0) > cutoffMs) continue;
      const p = proj(ev.lon, ev.lat, w, h);
      const isSecond = (ev.time_ms || 0) >= midT;
      if (curtainPct > 0 && curtainPct < 100) {
        if (p.x < splitX && isSecond) continue;
        if (p.x >= splitX && !isSecond) continue;
      }
      const r = Math.max(2.1, (Number(ev.mag ?? 4.5) - 3.6) * 2.0);
      ctx.fillStyle = isSecond ? "rgba(180, 247, 151, 0.84)" : "rgba(118, 219, 212, 0.72)";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }

    if (curtainPct > 2 && curtainPct < 98) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, h); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.font = "600 10px ui-monospace, monospace";
      ctx.fillText("İLK 15 GÜN", Math.max(8, splitX - 78), 16);
      ctx.fillText("SON 15 GÜN", Math.min(w - 82, splitX + 8), 16);
    }

    const cp = proj(activeCity.lon, activeCity.lat, w, h);
    ctx.strokeStyle = "#FFE082"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cp.x, cp.y, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#FFE082"; ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillText(activeCity.name, cp.x + 10, cp.y + 4);

    if (showSensors && algoPins.length) {
      const active = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
      for (let i = 0; i < active.length; i++) {
        const p = proj(active[i].lon, active[i].lat, w, h);
        ctx.fillStyle = "rgba(180, 247, 151, 0.14)";
        ctx.strokeStyle = "#B4F797";
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "600 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`S${i + 1}`, p.x, p.y + 3);
        ctx.textAlign = "left";
      }
      if (droppedSensors > 0) {
        for (const s of algoPins.slice(algoPins.length - droppedSensors)) {
          const p = proj(s.lon, s.lat, w, h);
          ctx.strokeStyle = "#FF8686"; ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(p.x - 7, p.y - 7); ctx.lineTo(p.x + 7, p.y + 7);
          ctx.moveTo(p.x + 7, p.y - 7); ctx.lineTo(p.x - 7, p.y + 7);
          ctx.stroke();
        }
      }
    }
  }

  timeSlider.addEventListener("input", () => {
    timeCutoff = Number(timeSlider.value);
    const cnt = events.filter((e) => (e.time_ms || 0) <= minT + (maxT - minT) * timeCutoff).length;
    timeLabel.textContent = `${Math.max(1, Math.round(timeCutoff * 30))}. gün (${cnt} kayıt)`;
    drawMainMap();
  });
  curtainSlider.addEventListener("input", () => { curtainPct = Number(curtainSlider.value); drawMainMap(); });
  playBtn.addEventListener("click", () => {
    playing = !playing;
    playBtn.textContent = playing ? "Durdur" : "Oynat";
    if (playing) {
      if (timeCutoff >= 0.99) timeCutoff = 0.05;
      playTimer = setInterval(() => {
        timeCutoff = Math.min(1, timeCutoff + 0.025);
        timeSlider.value = String(timeCutoff);
        const cnt = events.filter((e) => (e.time_ms || 0) <= minT + (maxT - minT) * timeCutoff).length;
        timeLabel.textContent = `${Math.max(1, Math.round(timeCutoff * 30))}. gün (${cnt} kayıt)`;
        drawMainMap();
        if (timeCutoff >= 1) { playing = false; playBtn.textContent = "Oynat"; clearInterval(playTimer); }
      }, 130);
    } else {
      clearInterval(playTimer);
    }
  });
  plateBtn.addEventListener("click", () => { showPlates = !showPlates; plateBtn.textContent = `Levha Sınırları: ${showPlates ? "Açık" : "Kapalı"}`; drawMainMap(); });
  sensorBtn.addEventListener("click", () => { showSensors = !showSensors; sensorBtn.textContent = `Sensör Ağı: ${showSensors ? "Açık" : "Kapalı"}`; drawMainMap(); });

  const mapSection = createElement("section", { className: "panel stack", style: "gap:12px;" }, [
    createElement("div", { className: "row-between", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("span", { className: "panel-label", textContent: "01 · ZAMANSAL ANALİZ, LEVHA SINIRLARI VE AĞ DAYANIKLILIĞI" }),
      createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, [playBtn, plateBtn, sensorBtn])
    ]),
    createElement("div", { className: "pg-score-banner" }, [statusLine]),
    mapCanvas,
    createElement("div", { className: "pg-sliders" }, [
      createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Zaman penceresi:" }), timeSlider, timeLabel]),
      createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Kronolojik perde:" }), curtainSlider, createElement("span", { className: "mono", textContent: "15g | 15g" })]),
      createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, [
        createElement("span", { className: "muted", style: "font-size:0.82rem;", textContent: "Sensör arıza simülasyonu:" }),
        ...[0, 1, 2].map((d) => createElement("button", {
          type: "button", className: "btn btn-sm",
          textContent: d === 0 ? "Nominal (N)" : `N−${d} Arıza`,
          onClick: () => { droppedSensors = d; updateResilienceLine(); drawMainMap(); }
        }))
      ])
    ])
  ]);

  // ---- 2) Gutenberg-Richter Chart ----
  const grCanvas = createElement("canvas", { className: "pg-mini-canvas", role: "img", "aria-label": "Gutenberg-Richter frekans büyüklük grafiği" });
  function drawGR() {
    if (!gr) return;
    const r = grCanvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(r.width || 440));
    const h = 210;
    grCanvas.width = w; grCanvas.height = h;
    const ctx = grCanvas.getContext("2d");
    ctx.fillStyle = "#0B1613"; ctx.fillRect(0, 0, w, h);
    const padL = 42, padR = 16, padT = 18, padB = 28;
    const pw = w - padL - padR, ph = h - padT - padB;
    const minM = gr.mc, maxM = 7.8;
    const maxLog = Math.max(2.8, Math.log10(gr.n) + 0.15);

    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.fillStyle = "rgba(190,215,204,0.75)";
    ctx.font = "10px ui-monospace, monospace";
    for (let lg = 0; lg <= 3; lg++) {
      const y = padT + ph - (lg / maxLog) * ph;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(`10^${lg}`, 4, y + 3);
    }
    for (let m = 4.5; m <= 7.5; m += 1) {
      const x = padL + ((m - minM) / (maxM - minM)) * pw;
      ctx.fillText(`M${m.toFixed(1)}`, x - 12, h - 8);
    }

    // Fitted Gutenberg-Richter line
    ctx.strokeStyle = "#76DBD4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    const y0 = padT + ph - ((gr.aValue - gr.bValue * minM) / maxLog) * ph;
    const y1 = padT + ph - ((gr.aValue - gr.bValue * maxM) / maxLog) * ph;
    ctx.moveTo(padL, y0);
    ctx.lineTo(padL + pw, y1);
    ctx.stroke();

    // Empirical cumulative points
    ctx.fillStyle = "#B4F797";
    for (const pt of gr.bins) {
      const x = padL + ((pt.m - minM) / (maxM - minM)) * pw;
      const y = padT + ph - (pt.logN / maxLog) * ph;
      ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  const grCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "02 · GUTENBERG-RİCHTER YASASI (log₁₀N = a − bM)" }),
    createElement("p", {
      className: "muted", style: "font-size:0.82rem;margin:0;",
      textContent: gr ? `Aki MLE tahmini: b = ${gr.bValue.toFixed(3).replace(".", ",")} · a = ${gr.aValue.toFixed(2).replace(".", ",")} (n = ${gr.n}, Mc = 4,5).` : "Yeterli veri yok."
    }),
    grCanvas
  ]);

  // ---- 3) Seismic Moment & Radiated Energy Calculator ----
  const energyOut = createElement("div", { className: "pg-highlight mono" });
  const magASl = createElement("input", { type: "range", min: "4.5", max: "7.5", step: "0.1", value: "5.0", className: "pg-range" });
  const magBSl = createElement("input", { type: "range", min: "4.5", max: "8.5", step: "0.1", value: "7.4", className: "pg-range" });
  function updateEnergy() {
    const a = Number(magASl.value), b = Number(magBSl.value);
    const big = Math.max(a, b), small = Math.min(a, b);
    const eBig = seismicEnergyJ(big), eSmall = seismicEnergyJ(small);
    const m0Big = seismicMomentNm(big);
    energyOut.textContent = `M ${big.toFixed(1)} vs M ${small.toFixed(1)} → Enerji oranı: ${formatInteger(Math.round(eBig / eSmall))}× · E_s = ${formatSci(eBig)} J · M₀ = ${formatSci(m0Big)} N·m`;
  }
  magASl.addEventListener("input", updateEnergy);
  magBSl.addEventListener("input", updateEnergy);
  updateEnergy();
  const energyCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "03 · SİSMİK MOMENT (M₀) VE ENERJİ (E_s)" }),
    createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Referans Mw:" }), magASl]),
    createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Karşılaştırılan Mw:" }), magBSl]),
    energyOut
  ]);

  // ---- 4) Wadati-Benioff Depth Cross-Section ----
  const depthCanvas = createElement("canvas", { className: "pg-mini-canvas", role: "img", "aria-label": "Wadati-Benioff derinlik kesiti" });
  function drawDepthSection() {
    const r = depthCanvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(r.width || 440));
    const h = 210;
    depthCanvas.width = w; depthCanvas.height = h;
    const ctx = depthCanvas.getContext("2d");
    ctx.fillStyle = "#0B1613"; ctx.fillRect(0, 0, w, h);
    for (const d of [0, 70, 300, 500, 700]) {
      const y = 18 + (d / 700) * (h - 34);
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(w - 10, y); ctx.stroke();
      ctx.fillStyle = "rgba(190,215,204,0.75)";
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText(`${d}km`, 2, y + 3);
    }
    for (const ev of events) {
      const x = 40 + ((ev.lon + 180) / 360) * (w - 50);
      const y = 18 + (Math.min(700, Math.max(0, ev.depth_km ?? 10)) / 700) * (h - 34);
      const d = ev.depth_km ?? 10;
      ctx.fillStyle = d <= 70 ? "rgba(180,247,151,0.82)" : d <= 300 ? "rgba(118,219,212,0.82)" : "rgba(255,183,108,0.88)";
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  const depthCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "04 · WADATİ-BENİOFF DERİNLİK KESİTİ (0–700 KM)" }),
    createElement("p", { className: "muted", style: "font-size:0.82rem;margin:0;", textContent: "Yeşil: Sığ (≤70 km) · Turkuaz: Orta (70–300 km) · Kehribar: Derin (>300 km)." }),
    depthCanvas
  ]);

  // ---- 5) Omori Aftershock Sequence Chart ----
  const aftershocks = maxEv
    ? events
        .filter((e) => e.id !== maxEv.id && e.time_ms > maxEv.time_ms && haversineKm(e.lat, e.lon, maxEv.lat, maxEv.lon) <= 350)
        .map((e) => ({ dtH: (e.time_ms - maxEv.time_ms) / 3600000, mag: e.mag ?? 4.5 }))
    : [];
  const omoriCanvas = createElement("canvas", { className: "pg-mini-canvas", role: "img", "aria-label": "Omori artçı şok zaman grafiği" });
  function drawOmori() {
    const r = omoriCanvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(r.width || 440));
    const h = 210;
    omoriCanvas.width = w; omoriCanvas.height = h;
    const ctx = omoriCanvas.getContext("2d");
    ctx.fillStyle = "#0B1613"; ctx.fillRect(0, 0, w, h);
    if (!aftershocks.length) {
      ctx.fillStyle = "rgba(200,220,210,0.75)";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText("Ana şok sonrası 350 km içinde ek kayıt yok.", 20, h / 2);
      return;
    }
    const maxH = Math.max(24, ...aftershocks.map((a) => a.dtH));
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath(); ctx.moveTo(36, h - 24); ctx.lineTo(w - 14, h - 24); ctx.stroke();
    for (const a of aftershocks) {
      const x = 36 + (a.dtH / maxH) * (w - 50);
      const y = 20 + (1 - Math.min(1, (a.mag - 4.4) / 3.2)) * (h - 46);
      ctx.strokeStyle = "rgba(180,247,151,0.45)";
      ctx.beginPath(); ctx.moveTo(x, h - 24); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = "#B4F797";
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(190,215,204,0.75)";
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText("0 sa", 34, h - 8);
    ctx.fillText(`+${Math.round(maxH)} sa`, w - 58, h - 8);
  }
  const omoriCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "05 · OMORİ ARTÇI ŞOK ZAMAN SERİSİ" }),
    createElement("p", {
      className: "muted", style: "font-size:0.82rem;margin:0;",
      textContent: maxEv ? `Ana şok: ${maxEv.place || maxEv.id} (${formatMagnitude(maxEv.mag)}) · 350 km içi takip: ${aftershocks.length} kayıt.` : "—"
    }),
    omoriCanvas
  ]);

  // ---- 6) Regional Seismicity Matrix + Reference Cities ----
  const cityOut = createElement("div", { className: "pg-highlight" });
  function selectCity(c) {
    activeCity = c;
    let bestD = Infinity, bestE = null;
    for (const ev of events) {
      const d = haversineKm(ev.lat, ev.lon, c.lat, c.lon);
      if (d !== null && d < bestD) { bestD = d; bestE = ev; }
    }
    cityOut.textContent = bestE
      ? `${c.name}: en yakın kayıt ${formatDistanceKm(bestD, 1)} (${bestE.place || bestE.id}, ${formatMagnitude(bestE.mag, bestE.mag_type)}, derinlik ${Math.round(bestE.depth_km ?? 0)} km).`
      : "Veri bekleniyor…";
    drawMainMap();
  }
  const cityCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "06 · REFERANS ŞEHİR JEODEZİK MESAFESİ" }),
    createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, CITIES.map((c) =>
      createElement("button", { type: "button", className: "btn btn-sm", textContent: c.name, onClick: () => selectCity(c) })
    )),
    cityOut
  ]);

  const regionTable = createElement("table", { className: "data-table" }, [
    createElement("thead", {}, [createElement("tr", {}, [
      createElement("th", { textContent: "Bölge" }),
      createElement("th", { textContent: "Kayıt" }),
      createElement("th", { textContent: "M_max" }),
      createElement("th", { textContent: "Ort. Derinlik" }),
      createElement("th", { textContent: "Enerji Payı" })
    ])]),
    createElement("tbody", {}, REGIONS.map((reg) => {
      const inside = events.filter((e) => e.lat >= reg.latMin && e.lat <= reg.latMax && e.lon >= reg.lonMin && e.lon <= reg.lonMax);
      const maxM = inside.reduce((m, e) => Math.max(m, e.mag ?? 0), 0);
      const avgD = inside.length ? inside.reduce((s, e) => s + (e.depth_km ?? 0), 0) / inside.length : 0;
      const eShare = inside.reduce((s, e) => s + seismicEnergyJ(Number(e.mag ?? 4.5)), 0) / totalEnergy;
      return createElement("tr", {}, [
        createElement("td", { textContent: reg.name }),
        createElement("td", { className: "mono", textContent: formatInteger(inside.length) }),
        createElement("td", { className: "mono", textContent: inside.length ? `M ${maxM.toFixed(1)}` : "—" }),
        createElement("td", { className: "mono", textContent: inside.length ? `${Math.round(avgD)} km` : "—" }),
        createElement("td", { className: "mono", textContent: formatPercent(eShare, 1) })
      ]);
    }))
  ]);
  const regionCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "07 · BÖLGESEL SİSMİSİTE MATRİSİ" }),
    regionTable
  ]);

  // ---- 7) Reproducible Python/NumPy Script ----
  const pySnippet = [
    "import json, math, urllib.request",
    'url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson"',
    'data = json.loads(urllib.request.urlopen(url).read())["features"]',
    'mags = [f["properties"]["mag"] for f in data if (f["properties"]["mag"] or 0) >= 4.5]',
    "mc, dm = 4.5, 0.05",
    "b_mle = math.log10(math.e) / (sum(mags)/len(mags) - (mc - dm))",
    'print(f"n={len(mags)}, Aki MLE b-value={b_mle:.3f}")'
  ].join("\n");

  const devCard = createElement("section", { className: "panel stack" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "08 · YENİDEN ÜRETİLEBİLİR PYTHON KODU" }),
      createElement("button", { type: "button", className: "btn btn-sm", textContent: "Kodu Kopyala", onClick: (e) => {
        navigator.clipboard?.writeText(pySnippet);
        e.currentTarget.textContent = "Kopyalandı";
        setTimeout(() => { e.target.textContent = "Kodu Kopyala"; }, 1800);
      } })
    ]),
    createElement("pre", { className: "pg-code", textContent: pySnippet })
  ]);

  // ---- 09) Real-Time P-Wave / S-Wave Early Warning Horizon Simulator (S − P) ----
  const VP_KM_S = 6.0;  // Typical upper-crust P-wave velocity (km/s)
  const VS_KM_S = 3.5;  // Typical upper-crust S-wave velocity (km/s)
  const psCanvas = createElement("canvas", { className: "pg-mini-canvas", role: "img", "aria-label": "P ve S dalgası erken uyarı ufku simülatörü" });
  const psSummary = createElement("div", { className: "pg-highlight mono" });
  const psPlayBtn = createElement("button", { type: "button", className: "btn btn-sm btn-primary", textContent: "Dalgayı Başlat" });
  let psRunning = false;
  let psRaf = null;
  let psT = 0; // simulated seconds
  let psSource = maxEv || events[events.length - 1];
  let psTarget = CITIES[0];
  let psSimScale = 12; // speed multiplier (12x real time)

  function getPsMetrics() {
    if (!psSource) return null;
    const d = Math.max(1, haversineKm(psSource.lat, psSource.lon, psTarget.lat, psTarget.lon) || 1);
    const tP = d / VP_KM_S;
    const tS = d / VS_KM_S;
    const warningSec = Math.max(0, tS - tP);
    const blindZone = d < 35;
    return { d, tP, tS, warningSec, blindZone };
  }

  function updatePsText() {
    const m = getPsMetrics();
    if (!m) { psSummary.textContent = "Veri bekleniyor…"; return; }
    psSummary.textContent = m.blindZone
      ? `KÖR BÖLGE (${formatDistanceKm(m.d, 1)}) · t_P=${m.tP.toFixed(1)}s · t_S=${m.tS.toFixed(1)}s · Erken uyarı süresi kritik (<5 s).`
      : `${psTarget.name} (${formatDistanceKm(m.d, 0)}) · P: ${m.tP.toFixed(1)}s · S: ${m.tS.toFixed(1)}s · Hazırlık penceresi (S−P): +${m.warningSec.toFixed(1)} saniye`;
  }

  function drawPsFrame() {
    const m = getPsMetrics();
    const r = psCanvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(r.width || 900));
    const h = 230;
    psCanvas.width = w; psCanvas.height = h;
    const ctx = psCanvas.getContext("2d");
    ctx.fillStyle = "#081210"; ctx.fillRect(0, 0, w, h);
    if (!m) return;

    const padX = 56;
    const lineY = 104;
    const startX = padX;
    const endX = w - padX;
    const spanPx = Math.max(120, endX - startX);
    const pxPerKm = spanPx / m.d;

    // Geodesic axis
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(startX, lineY); ctx.lineTo(endX, lineY); ctx.stroke();

    // Expanding P-wave (turquoise) & S-wave (amber) wavefronts along real distance
    const rP = Math.min(m.d * 1.15, psT * VP_KM_S) * pxPerKm;
    const rS = Math.min(m.d * 1.15, psT * VS_KM_S) * pxPerKm;

    // Blind zone shaded ring near epicenter
    const bzPx = Math.min(spanPx * 0.25, 35 * pxPerKm);
    ctx.fillStyle = "rgba(255, 134, 134, 0.14)";
    ctx.beginPath(); ctx.arc(startX, lineY, Math.max(10, bzPx), 0, Math.PI * 2); ctx.fill();

    if (rP > 2) {
      ctx.strokeStyle = "#76DBD4";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(startX, lineY, rP, 0, Math.PI * 2); ctx.stroke();
    }
    if (rS > 2) {
      ctx.strokeStyle = "#FFB76C";
      ctx.lineWidth = 2.6;
      ctx.fillStyle = "rgba(255, 183, 108, 0.08)";
      ctx.beginPath(); ctx.arc(startX, lineY, rS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Epicenter & target city nodes
    ctx.fillStyle = "#FF8686";
    ctx.beginPath(); ctx.arc(startX, lineY, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#FFE082";
    ctx.beginPath(); ctx.arc(endX, lineY, 5.5, 0, Math.PI * 2); ctx.fill();

    ctx.font = "600 11px ui-monospace, monospace";
    ctx.fillStyle = "#F3F6EE";
    ctx.fillText(`Odak (${formatMagnitude(psSource.mag)})`, startX - 10, lineY - 22);
    ctx.textAlign = "right";
    ctx.fillText(`${psTarget.name} · ${formatDistanceKm(m.d, 0)}`, endX + 10, lineY - 22);
    ctx.textAlign = "left";

    // Synchronized synthetic P / S arrival seismogram trace along bottom
    const sigY = 186;
    const maxSigT = m.tS * 1.18;
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(startX, sigY); ctx.lineTo(endX, sigY); ctx.stroke();

    ctx.strokeStyle = "#B4F797";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const samples = 180;
    const drawUntil = psRunning || psT > 0 ? Math.min(maxSigT, psT) : maxSigT;
    for (let i = 0; i <= samples; i++) {
      const tt = (i / samples) * maxSigT;
      if (tt > drawUntil) break;
      const x = startX + (tt / maxSigT) * spanPx;
      let amp = 0;
      if (tt >= m.tP && tt < m.tS) amp = Math.sin((tt - m.tP) * 9) * 8 * Math.exp(-(tt - m.tP) / Math.max(8, m.warningSec));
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
    const speed = Math.max(m.tS / 5.5, 4); // ~5.5s crisp animation regardless of distance
    psT += 0.016 * speed;
    drawPsFrame();
    if (psT >= m.tS * 1.18) {
      psRunning = false;
      psPlayBtn.textContent = "Tekrar Başlat";
      return;
    }
    psRaf = requestAnimationFrame(stepPs);
  }

  psPlayBtn.addEventListener("click", () => {
    psT = 0;
    psRunning = true;
    psPlayBtn.textContent = "Simülasyon Çalışıyor…";
    if (psRaf) cancelAnimationFrame(psRaf);
    psRaf = requestAnimationFrame(stepPs);
  });

  const psCard = createElement("section", { className: "panel stack", style: "gap:10px;" }, [
    createElement("div", { className: "row-between", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("span", { className: "panel-label", textContent: "09 · P-DALGASI / S-DALGASI ERKEN UYARI UFKU (S − P SİMÜLATÖRÜ)" }),
      createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, [
        ...CITIES.slice(0, 4).map((c) => createElement("button", {
          type: "button", className: "btn btn-sm", textContent: c.name,
          onClick: () => { psTarget = c; psT = 0; psRunning = false; psPlayBtn.textContent = "Dalgayı Başlat"; updatePsText(); drawPsFrame(); }
        })),
        psPlayBtn
      ])
    ]),
    createElement("p", {
      className: "muted", style: "font-size:0.82rem;margin:0;",
      textContent: "Üst kabuk hız modeli: Vp = 6,0 km/s (turkuaz ilk dalga), Vs = 3,5 km/s (kehribar yıkıcı dalga). Kırmızı bölge: yaklaşık 35 km erken uyarı kör bölgesi."
    }),
    psSummary,
    psCanvas
  ]);

  function downloadSummaryJson() {
    const payload = {
      project: "TELLURIC Analiz Laboratuvarı",
      event_count: events.length,
      gutenberg_richter: gr ? { mc: gr.mc, b_mle: Number(gr.bValue.toFixed(4)), a_value: Number(gr.aValue.toFixed(4)) } : null,
      depth_classes: { shallow_le_70km: shallowCount, intermediate_70_300km: interCount, deep_gt_300km: deepCount },
      total_radiated_energy_joule: totalEnergy,
      max_event: maxEv ? { id: maxEv.id, place: maxEv.place, mag: maxEv.mag, depth_km: maxEv.depth_km } : null,
      aftershocks_350km_count: aftershocks.length
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "telluric-bilimsel-ozet.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  container.replaceChildren(
    header,
    kpiStrip,
    mapSection,
    psCard,
    createElement("div", { className: "pg-two-col" }, [grCard, energyCard]),
    createElement("div", { className: "pg-two-col" }, [depthCard, omoriCard]),
    createElement("div", { className: "pg-two-col" }, [cityCard, regionCard]),
    devCard
  );

  selectCity(activeCity);
  updatePsText();

  runAperture({ budget: 8, radius_km: 250, target_mode: "group" })
    .then((r) => {
      algoPins = r?.data?.greedy?.selected || [];
      algoTotal = r?.data?.greedy?.test_total ?? testEvents.length;
      updateResilienceLine();
      drawMainMap();
    })
    .catch(() => { updateResilienceLine(); drawMainMap(); });

  requestAnimationFrame(() => { drawMainMap(); drawPsFrame(); drawGR(); drawDepthSection(); drawOmori(); });

  const onResize = () => { drawMainMap(); drawPsFrame(); drawGR(); drawDepthSection(); drawOmori(); };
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
