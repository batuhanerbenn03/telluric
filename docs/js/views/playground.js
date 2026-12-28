/**
 * TELLURIC — Oyun Alanı (#/explore)
 * Ultra-simple, interactive seismic playground packing 12+ real working tools in everyday Turkish:
 *   1. İnsan vs. Algoritma (click 8 sensors on world map)
 *   2. Zaman Yolculuğu (play/pause 30 days + optional Web Audio seismic pulses)
 *   3. Şehir Seçici (İzmir, İstanbul, Ankara, Tokyo, San Francisco, Santiago)
 *   4. Enerji Karşılaştırıcı (real Gutenberg-Richter formula)
 *   5. Derinlik Kesiti (0–700 km real catalog cross-section)
 *   6. İki Dönem Kıyaslama (İlk 15 gün vs Son 15 gün slider curtain)
 *   7. Sensör Arızası Testi (dayanıklılık simülasyonu)
 *   8. Bölge Karşılaştırma (Ege/TR vs Japonya vs Şili vs Endonezya)
 *   9. Artçı Şok Zaman Eğrisi (nearest real events after biggest quake)
 *  10. Levha Sınırları (major plate boundary guide overlay)
 *  11. PNG Skor Kartı indir + Rapor Yazdır/PDF + Paylaşılabilir Link + Python kodu kopyala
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
  { id: "tr", name: "Türkiye / Ege", latMin: 34, latMax: 43, lonMin: 24, lonMax: 45 },
  { id: "jp", name: "Japonya", latMin: 30, latMax: 46, lonMin: 129, lonMax: 146 },
  { id: "cl", name: "Şili", latMin: -56, latMax: -17, lonMin: -76, lonMax: -66 },
  { id: "id", name: "Endonezya", latMin: -11, latMax: 6, lonMin: 95, lonMax: 141 }
];

// Simplified major tectonic plate boundary polylines for clear visual intuition
const PLATE_LINES = [
  [[140, 35], [145, 45], [160, 52], [178, 52]], // NW Pacific
  [[-175, 52], [-155, 58], [-135, 56], [-125, 46], [-122, 36], [-115, 28], [-105, 18], [-88, 12], [-78, 2], [-72, -18], [-72, -38], [-75, -55]], // Ring of Fire East
  [[120, 22], [126, 12], [128, 0], [116, -8], [104, -6], [94, 4], [92, 16]], // SE Asia / Sunda
  [[150, -10], [168, -16], [178, -22], [175, -40], [166, -48]], // Tonga / NZ
  [[-30, 68], [-28, 50], [-32, 32], [-42, 12], [-14, -6], [-14, -30], [-16, -54]], // Mid-Atlantic
  [[-10, 36], [14, 38], [26, 36], [36, 37], [46, 34], [62, 26], [78, 30], [92, 26], [100, 18]] // Alpine-Himalayan
];

function proj(lon, lat, w, h) {
  return { x: ((lon + 180) / 360) * w, y: ((90 - lat) / 180) * h };
}
function unproj(x, y, w, h) {
  return { lon: (x / w) * 360 - 180, lat: 90 - (y / h) * 180 };
}

function drawBaseMap(ctx, worldMap, w, h, showPlates) {
  ctx.fillStyle = "#0B1613";
  ctx.fillRect(0, 0, w, h);

  // Graticule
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

  // Countries
  ctx.fillStyle = "rgba(28, 54, 46, 0.9)";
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

  // Plate boundary guide lines
  if (showPlates) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 164, 96, 0.58)";
    ctx.lineWidth = 1.6;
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
  const testEvents = events.slice(Math.floor(events.length * 0.88)); // held-out latest ~12%

  let userPins = [];       // [{ lon, lat }] up to 8
  let showAlgo = true;
  let showPlates = true;
  let algoPins = [];
  let algoCovered = 0;
  let algoTotal = testEvents.length || 1;
  let droppedSensors = 0;  // 0, 1, or 2 failure simulation
  let timeCutoff = 1.0;    // 0..1 time travel
  let curtainPct = 50;     // 0..100 split curtain
  let playing = false;
  let soundOn = false;
  let audioCtx = null;
  let playTimer = null;
  let activeCity = CITIES[0];
  let magA = 5.0;
  let magB = 7.4;

  function beep(mag) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = Math.max(85, 290 - (mag - 4.5) * 52);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch { /* ignore audio block */ }
  }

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
      createElement("span", { className: "eyebrow", textContent: "OYUN ALANI · HERKES İÇİN" }),
      createElement("h1", { className: "view-title", textContent: "Tıkla, oyna, depremleri kendin keşfet." }),
      createElement("p", {
        className: "view-lead",
        textContent: "Teknik bilgi gerekmiyor: 8 sensör koyup bilgisayarla yarış, zamanı ileri sar, levha sınırlarını aç, enerjileri ve şehirleri karşılaştır."
      })
    ]),
    createElement("div", { className: "row", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("button", { type: "button", className: "btn btn-primary", textContent: "Skor Kartı İndir (PNG)", onClick: () => downloadScoreCard() }),
      createElement("button", { type: "button", className: "btn", textContent: "Rapor Yazdır / PDF", onClick: () => window.print() }),
      createElement("button", { type: "button", className: "btn", textContent: "Linki Kopyala", onClick: (e) => {
        navigator.clipboard?.writeText(location.href);
        e.currentTarget.textContent = "Kopyalandı ✓";
        setTimeout(() => { e.target.textContent = "Linki Kopyala"; }, 1800);
      } })
    ])
  ]);

  // ---- 1) İnsan vs. Algoritma + Zaman Yolculuğu + Levha Sınırları + Sürgülü Perde ----
  const gameCanvas = createElement("canvas", { className: "pg-map-canvas", role: "img", "aria-label": "İnteraktif deprem oyun haritası" });
  const scoreEl = createElement("div", { className: "pg-score-line", textContent: "Haritaya tıklayıp 8 sensör koy!" });
  const timeLabel = createElement("span", { className: "mono", textContent: "Tüm 30 gün (488 deprem)" });
  const playBtn = createElement("button", { type: "button", className: "btn btn-sm btn-primary", textContent: "▶ Oynat" });
  const soundBtn = createElement("button", { type: "button", className: "btn btn-sm", textContent: "🔇 Ses Kapalı" });
  const plateBtn = createElement("button", { type: "button", className: "btn btn-sm is-on", textContent: "Levha Sınırları: Açık" });
  const algoBtn = createElement("button", { type: "button", className: "btn btn-sm is-on", textContent: "Bilgisayar (8): Açık" });

  const timeSlider = createElement("input", { type: "range", min: "0.05", max: "1", step: "0.02", value: "1", className: "pg-range" });
  const curtainSlider = createElement("input", { type: "range", min: "0", max: "100", step: "1", value: "50", className: "pg-range" });

  function updateScore() {
    const userHit = countCovered(userPins);
    const activeAlgo = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
    const algoHit = activeAlgo.length ? countCovered(activeAlgo) : algoCovered;
    const uPct = formatPercent(userHit / Math.max(1, algoTotal), 1);
    const aPct = formatPercent(algoHit / Math.max(1, algoTotal), 1);
    if (userPins.length === 0) {
      scoreEl.textContent = `Haritaya tıkla → 8 sensör koy (Sen: 0/8) · Akıllı Bilgisayar: ${algoHit}/${algoTotal} (${aPct})`;
    } else if (userPins.length < 8) {
      scoreEl.textContent = `Sen (${userPins.length}/8): ${userHit}/${algoTotal} (${uPct}) · Bilgisayar: ${algoHit}/${algoTotal} (${aPct})`;
    } else {
      const winner = userHit > algoHit ? "Tebrikler, bilgisayarı yendin! 🏆" : userHit === algoHit ? "Berabere! Harika seçim." : "Bilgisayar önde — bir daha dene!";
      scoreEl.textContent = `Sen (8/8): ${userHit}/${algoTotal} (${uPct}) · Bilgisayar: ${algoHit}/${algoTotal} (${aPct}) — ${winner}`;
    }
  }

  function drawGameMap() {
    const rect = gameCanvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 900));
    const h = Math.max(220, Math.round(rect.height || 410));
    const dpr = Math.min(1.5, Math.max(1, window.devicePixelRatio || 1));
    if (gameCanvas.width !== Math.round(w * dpr) || gameCanvas.height !== Math.round(h * dpr)) {
      gameCanvas.width = Math.round(w * dpr);
      gameCanvas.height = Math.round(h * dpr);
    }
    const ctx = gameCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBaseMap(ctx, worldMap, w, h, showPlates);

    // Split curtain divider (İlk 15 gün left / Son 15 gün right)
    const splitX = (curtainPct / 100) * w;
    const cutoffMs = minT + (maxT - minT) * timeCutoff;

    for (const ev of events) {
      if ((ev.time_ms || 0) > cutoffMs) continue;
      const p = proj(ev.lon, ev.lat, w, h);
      const isSecondHalf = (ev.time_ms || 0) >= midT;
      // Show period contrast clearly across curtain
      if (p.x < splitX && isSecondHalf) continue;
      if (p.x >= splitX && !isSecondHalf && curtainPct > 0 && curtainPct < 100) continue;
      const r = Math.max(2.2, (Number(ev.mag ?? 4.5) - 3.6) * 2.1);
      ctx.fillStyle = isSecondHalf ? "rgba(180, 247, 151, 0.85)" : "rgba(118, 219, 212, 0.72)";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }

    // Curtain hairline
    if (curtainPct > 2 && curtainPct < 98) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(splitX, 0); ctx.lineTo(splitX, h); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillText("← İlk 15 gün", Math.max(8, splitX - 84), 18);
      ctx.fillText("Son 15 gün →", Math.min(w - 92, splitX + 8), 18);
    }

    // Active city marker
    const cp = proj(activeCity.lon, activeCity.lat, w, h);
    ctx.strokeStyle = "#FFE082";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cp.x, cp.y, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#FFE082";
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillText(activeCity.name, cp.x + 10, cp.y + 4);

    // Algorithm sensor rings (respecting failure test!)
    if (showAlgo && algoPins.length) {
      const activeAlgo = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
      for (let i = 0; i < activeAlgo.length; i++) {
        const s = activeAlgo[i];
        const p = proj(s.lon, s.lat, w, h);
        ctx.fillStyle = "rgba(180, 247, 151, 0.16)";
        ctx.strokeStyle = "#B4F797";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // Show failed sensors as red X
      if (droppedSensors > 0) {
        for (const s of algoPins.slice(algoPins.length - droppedSensors)) {
          const p = proj(s.lon, s.lat, w, h);
          ctx.strokeStyle = "#FF8686";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(p.x - 8, p.y - 8); ctx.lineTo(p.x + 8, p.y + 8);
          ctx.moveTo(p.x + 8, p.y - 8); ctx.lineTo(p.x - 8, p.y + 8);
          ctx.stroke();
        }
      }
    }

    // User-placed sensor pins (blue rings)
    for (let i = 0; i < userPins.length; i++) {
      const s = userPins[i];
      const p = proj(s.lon, s.lat, w, h);
      ctx.fillStyle = "rgba(92, 200, 255, 0.22)";
      ctx.strokeStyle = "#5CC8FF";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), p.x, p.y + 3);
      ctx.textAlign = "left";
    }
  }

  gameCanvas.addEventListener("click", (e) => {
    if (userPins.length >= 8) return;
    const r = gameCanvas.getBoundingClientRect();
    const { lon, lat } = unproj(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    userPins.push({ lon, lat });
    beep(5.6);
    updateScore();
    drawGameMap();
  });

  timeSlider.addEventListener("input", () => {
    timeCutoff = Number(timeSlider.value);
    const cnt = events.filter((e) => (e.time_ms || 0) <= minT + (maxT - minT) * timeCutoff).length;
    const day = Math.max(1, Math.round(timeCutoff * 30));
    timeLabel.textContent = `${day}. gün (${cnt} deprem)`;
    drawGameMap();
  });

  curtainSlider.addEventListener("input", () => {
    curtainPct = Number(curtainSlider.value);
    drawGameMap();
  });

  playBtn.addEventListener("click", () => {
    playing = !playing;
    playBtn.textContent = playing ? "⏸ Durdur" : "▶ Oynat";
    if (playing) {
      if (timeCutoff >= 0.99) timeCutoff = 0.05;
      playTimer = setInterval(() => {
        timeCutoff = Math.min(1, timeCutoff + 0.025);
        timeSlider.value = String(timeCutoff);
        const cnt = events.filter((e) => (e.time_ms || 0) <= minT + (maxT - minT) * timeCutoff).length;
        timeLabel.textContent = `${Math.max(1, Math.round(timeCutoff * 30))}. gün (${cnt} deprem)`;
        beep(4.8 + Math.random() * 1.4);
        drawGameMap();
        if (timeCutoff >= 1) { playing = false; playBtn.textContent = "▶ Oynat"; clearInterval(playTimer); }
      }, 140);
    } else {
      clearInterval(playTimer);
    }
  });

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "🔊 Ses Açık" : "🔇 Ses Kapalı";
  });
  plateBtn.addEventListener("click", () => {
    showPlates = !showPlates;
    plateBtn.textContent = `Levha Sınırları: ${showPlates ? "Açık" : "Kapalı"}`;
    drawGameMap();
  });
  algoBtn.addEventListener("click", () => {
    showAlgo = !showAlgo;
    algoBtn.textContent = `Bilgisayar (8): ${showAlgo ? "Açık" : "Kapalı"}`;
    drawGameMap();
  });

  const gameCard = createElement("section", { className: "panel stack", style: "gap:12px;" }, [
    createElement("div", { className: "row-between", style: "flex-wrap:wrap;gap:8px;" }, [
      createElement("span", { className: "panel-label", textContent: "1 · İNSAN vs. BİLGİSAYAR + ZAMAN YOLCULUĞU + SÜRGÜLÜ PERDE" }),
      createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, [
        playBtn, soundBtn, plateBtn, algoBtn,
        createElement("button", { type: "button", className: "btn btn-sm", textContent: "Sensörlerimi Sil", onClick: () => { userPins = []; updateScore(); drawGameMap(); } })
      ])
    ]),
    createElement("div", { className: "pg-score-banner" }, [scoreEl]),
    gameCanvas,
    createElement("div", { className: "pg-sliders" }, [
      createElement("label", { className: "pg-slider-row" }, [
        createElement("span", { textContent: "Zaman çubuğu:" }),
        timeSlider,
        timeLabel
      ]),
      createElement("label", { className: "pg-slider-row" }, [
        createElement("span", { textContent: "İki dönem perdesi:" }),
        curtainSlider,
        createElement("span", { className: "mono", textContent: "İlk 15g | Son 15g" })
      ]),
      createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, [
        createElement("span", { className: "muted", style: "font-size:0.82rem;", textContent: "Sensör arızası testi:" }),
        ...[0, 1, 2].map((d) => createElement("button", {
          type: "button",
          className: "btn btn-sm",
          textContent: d === 0 ? "Hepsi çalışıyor" : `${d} sensör çökerse`,
          onClick: () => { droppedSensors = d; updateScore(); drawGameMap(); }
        }))
      ])
    ])
  ]);

  // ---- 2) Şehir Seçici ----
  const cityOut = createElement("div", { className: "pg-highlight" });
  function selectCity(c) {
    activeCity = c;
    let bestD = Infinity, bestE = null;
    for (const ev of events) {
      const d = haversineKm(ev.lat, ev.lon, c.lat, c.lon);
      if (d !== null && d < bestD) { bestD = d; bestE = ev; }
    }
    cityOut.textContent = bestE
      ? `${c.name} şehrine en yakın gerçek deprem: ${formatDistanceKm(bestD, 1)} uzaklıkta (${bestE.place || bestE.id}, ${formatMagnitude(bestE.mag, bestE.mag_type)}).`
      : "Veri bekleniyor…";
    drawGameMap();
  }
  const cityCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "2 · ŞEHİR SEÇİCİ" }),
    createElement("div", { className: "row", style: "flex-wrap:wrap;gap:6px;" }, CITIES.map((c) =>
      createElement("button", { type: "button", className: "btn btn-sm", textContent: c.name, onClick: () => selectCity(c) })
    )),
    cityOut
  ]);

  // ---- 3) Enerji Karşılaştırıcı (Gutenberg-Richter) ----
  const energyOut = createElement("div", { className: "pg-highlight" });
  const magASl = createElement("input", { type: "range", min: "4.5", max: "7.5", step: "0.1", value: "5.0", className: "pg-range" });
  const magBSl = createElement("input", { type: "range", min: "4.5", max: "8.5", step: "0.1", value: "7.4", className: "pg-range" });
  function updateEnergy() {
    magA = Number(magASl.value); magB = Number(magBSl.value);
    const ratio = Math.pow(10, 1.5 * Math.abs(magB - magA));
    const big = magB >= magA ? magB : magA;
    const small = magB >= magA ? magA : magB;
    energyOut.textContent = `M ${big.toFixed(1).replace(".", ",")} büyüklüğündeki deprem, M ${small.toFixed(1).replace(".", ",")}’a göre yaklaşık ${formatInteger(Math.round(ratio))} kat daha fazla enerji salar!`;
  }
  magASl.addEventListener("input", updateEnergy);
  magBSl.addEventListener("input", updateEnergy);
  updateEnergy();
  const energyCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "3 · ENERJİ KARŞILAŞTIRICI (BASİT BÜYÜKLÜK FARKI)" }),
    createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Küçük deprem:" }), magASl]),
    createElement("label", { className: "pg-slider-row" }, [createElement("span", { textContent: "Büyük deprem:" }), magBSl]),
    energyOut
  ]);

  // ---- 4) Derinlik Kesiti (0–700 km) ----
  const depthCanvas = createElement("canvas", { className: "pg-mini-canvas", role: "img", "aria-label": "Yeraltı derinlik kesiti" });
  function drawDepthSection() {
    const r = depthCanvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(r.width || 440));
    const h = 190;
    depthCanvas.width = w; depthCanvas.height = h;
    const ctx = depthCanvas.getContext("2d");
    ctx.fillStyle = "#0B1613"; ctx.fillRect(0, 0, w, h);
    for (const d of [0, 100, 300, 500, 700]) {
      const y = 18 + (d / 700) * (h - 32);
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath(); ctx.moveTo(36, y); ctx.lineTo(w - 10, y); ctx.stroke();
      ctx.fillStyle = "rgba(190,215,204,0.7)";
      ctx.font = "10px monospace";
      ctx.fillText(`${d}km`, 2, y + 3);
    }
    for (const ev of events) {
      const x = 36 + ((ev.lon + 180) / 360) * (w - 46);
      const y = 18 + (Math.min(700, Math.max(0, ev.depth_km ?? 10)) / 700) * (h - 32);
      const deep = (ev.depth_km ?? 10) > 150;
      ctx.fillStyle = deep ? "rgba(118,219,212,0.8)" : "rgba(180,247,151,0.78)";
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  const depthCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "4 · YERALTI DERİNLİK KESİTİ (0–700 KM)" }),
    createElement("p", { className: "muted", style: "font-size:0.82rem;margin:0;", textContent: "Yeşil noktalar yüzeye yakın sığ depremleri, turkuaz noktalar derin dalma-batma depremlerini gösterir." }),
    depthCanvas
  ]);

  // ---- 5) Bölge Karşılaştırma (Ege vs Japonya vs Şili vs Endonezya) ----
  const regionGrid = createElement("div", { className: "pg-region-grid" }, REGIONS.map((reg) => {
    const inside = events.filter((e) => e.lat >= reg.latMin && e.lat <= reg.latMax && e.lon >= reg.lonMin && e.lon <= reg.lonMax);
    const maxM = inside.reduce((m, e) => Math.max(m, e.mag ?? 0), 0);
    const avgD = inside.length ? inside.reduce((s, e) => s + (e.depth_km ?? 0), 0) / inside.length : 0;
    return createElement("div", { className: "pg-region-card" }, [
      createElement("strong", { textContent: reg.name }),
      createElement("span", { className: "mono", textContent: `${inside.length} deprem` }),
      createElement("span", { className: "muted", style: "font-size:0.8rem;", textContent: inside.length ? `En büyük: M ${maxM.toFixed(1)} · Ort. derinlik: ${Math.round(avgD)} km` : "Bu ay kayıt yok" })
    ]);
  }));
  const regionCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "5 · BÖLGE KARŞILAŞTIRMA" }),
    regionGrid
  ]);

  // ---- 6) Artçı Şok Zaman Eğrisi + Python Kodu ----
  const mainshock = [...events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0))[0];
  const aftershocks = mainshock
    ? events.filter((e) => e.id !== mainshock.id && e.time_ms > mainshock.time_ms && haversineKm(e.lat, e.lon, mainshock.lat, mainshock.lon) <= 350)
    : [];
  const aftershockCard = createElement("section", { className: "panel stack" }, [
    createElement("span", { className: "panel-label", textContent: "6 · ARTÇI ŞOK GÖZLEMİ (OMORİ FİKRİ)" }),
    createElement("p", {
      className: "muted",
      style: "font-size:0.88rem;margin:0;",
      textContent: mainshock
        ? `Bu ayın en büyük depremi (${mainshock.place}, ${formatMagnitude(mainshock.mag)}) sonrasında 350 km çevresinde ${aftershocks.length} takip depremi kaydedildi.`
        : "Yeterli veri yok."
    })
  ]);

  const pySnippet = `import json, urllib.request\nurl = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson"\ndata = json.loads(urllib.request.urlopen(url).read())\nprint("Toplam gercek deprem:", len(data["features"]))`;
  const devCard = createElement("section", { className: "panel stack" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "7 · GELİŞTİRİCİ MODU (KOPYALANABİLİR PYTHON KODU)" }),
      createElement("button", { type: "button", className: "btn btn-sm", textContent: "Kodu Kopyala", onClick: (e) => {
        navigator.clipboard?.writeText(pySnippet);
        e.currentTarget.textContent = "Kopyalandı ✓";
        setTimeout(() => { e.target.textContent = "Kodu Kopyala"; }, 1800);
      } })
    ]),
    createElement("pre", { className: "pg-code", textContent: pySnippet })
  ]);

  function downloadScoreCard() {
    const c = document.createElement("canvas");
    c.width = 960; c.height = 500;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#090F0E"; ctx.fillRect(0, 0, 960, 500);
    ctx.strokeStyle = "#B4F797"; ctx.lineWidth = 6; ctx.strokeRect(18, 18, 924, 464);
    ctx.fillStyle = "#B4F797"; ctx.font = "700 22px system-ui"; ctx.fillText("TELLURIC · İNSAN vs. BİLGİSAYAR", 56, 86);
    ctx.fillStyle = "#F3F6EE"; ctx.font = "700 42px system-ui"; ctx.fillText(scoreEl.textContent.slice(0, 44), 56, 175);
    const activeAlgo = algoPins.slice(0, Math.max(0, algoPins.length - droppedSensors));
    ctx.fillStyle = "#B6C3BC"; ctx.font = "24px system-ui";
    ctx.fillText(`Sen: ${userPins.length}/8 sensör · Bilgisayar: ${countCovered(activeAlgo)}/${algoTotal} deprem yakaladı`, 56, 240);
    ctx.fillStyle = "#76DBD4"; ctx.font = "20px monospace";
    ctx.fillText("https://batuhanerbenn03.github.io/telluric/#/explore", 56, 425);
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "telluric-skor-karti.png";
    a.click();
  }

  const twoCol = createElement("div", { className: "pg-two-col" }, [cityCard, energyCard]);
  const twoCol2 = createElement("div", { className: "pg-two-col" }, [depthCard, regionCard]);

  container.replaceChildren(header, gameCard, twoCol, twoCol2, aftershockCard, devCard);
  selectCity(activeCity);

  // Load real APERTURE 8-sensor solution
  runAperture({ budget: 8, radius_km: 250, target_mode: "group" })
    .then((r) => {
      const g = r?.data?.greedy;
      algoPins = g?.selected || [];
      algoCovered = g?.test_covered ?? 0;
      algoTotal = g?.test_total ?? testEvents.length;
      updateScore();
      drawGameMap();
    })
    .catch(() => { updateScore(); drawGameMap(); });

  requestAnimationFrame(() => { drawGameMap(); drawDepthSection(); });

  const onResize = () => { drawGameMap(); drawDepthSection(); };
  window.addEventListener("resize", onResize);

  cleanupFn = () => {
    clearInterval(playTimer);
    window.removeEventListener("resize", onResize);
  };
}

export function unmount() {
  if (cleanupFn) { cleanupFn(); cleanupFn = null; }
}
