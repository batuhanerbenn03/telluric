/**
 * TELLURIC — Brand-New Simple Interactive UI
 * 4 plain tabs, 1 font, 0 jargon, 100% real earthquake data from static-api/.
 */

const CITIES = [
  { id: "izmir", name: "İzmir", lat: 38.4237, lon: 27.1428 },
  { id: "istanbul", name: "İstanbul", lat: 41.0082, lon: 28.9784 },
  { id: "ankara", name: "Ankara", lat: 39.9334, lon: 32.8597 },
  { id: "tokyo", name: "Tokyo", lat: 35.6762, lon: 139.6503 }
];

const GROUP_COLORS = ["#7ce09b", "#6fd3cc", "#f5c26b", "#ff8e9e", "#b9a6ff", "#87d6ff"];

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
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
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function fmtNum(n) {
  return new Intl.NumberFormat("tr-TR").format(Math.round(n));
}

function fmtMag(m) {
  return Number(m ?? 0).toFixed(1).replace(".", ",");
}

const data = {
  events: [],
  worldMap: null,
  groups: null,
  sensors: null
};

const state = {
  tab: "harita",
  mapMode: "all",       // "all" | "groups"
  selectedEvent: null,
  sensorMode: "smart",  // "smart" | "simple"
  waveEventId: null,
  waveCityId: "izmir",
  waveTimer: null,
  waveSec: 0
};

function stopWave() {
  if (state.waveTimer) {
    cancelAnimationFrame(state.waveTimer);
    state.waveTimer = null;
  }
}

function setTab(tab) {
  stopWave();
  state.tab = tab;
  document.querySelectorAll(".tab").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.tab === tab);
  });
  history.replaceState(null, "", `#${tab}`);
  window.scrollTo({ top: 0, behavior: "instant" });
  render();
}

/* ---------- 1) HARİTA ---------- */
function renderMapTab(root) {
  const events = data.events;
  const izmir = CITIES[0];
  let nearest = null;
  let nearestKm = Infinity;
  let biggest = null;
  for (const ev of events) {
    if (!biggest || (ev.mag ?? 0) > (biggest.mag ?? 0)) biggest = ev;
    const d = haversineKm(ev.lat, ev.lon, izmir.lat, izmir.lon);
    if (d < nearestKm) { nearestKm = d; nearest = ev; }
  }

  const groupMap = new Map();
  for (const m of data.groups?.members || []) {
    if (m.cluster_id) groupMap.set(m.event_id, m.cluster_id);
  }
  const groupCount = data.groups?.cluster_count ?? 0;

  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  const detail = el("div", { class: "result" });

  function updateDetail(ev) {
    if (!ev) {
      detail.textContent = "Haritada herhangi bir noktaya tıklayınca o depremin bilgisi burada görünür.";
      return;
    }
    const km = haversineKm(ev.lat, ev.lon, izmir.lat, izmir.lon);
    detail.textContent = `${ev.place || "Bilinmeyen bölge"} — Büyüklük: ${fmtMag(ev.mag)} · Derinlik: ${Math.round(ev.depth_km ?? 0)} km · İzmir’e uzaklık: ${fmtNum(km)} km`;
  }

  let hitPoints = [];
  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);
    hitPoints = [];

    for (const ev of events) {
      const p = proj(ev.lon, ev.lat, w, h);
      const r = Math.max(3, (Number(ev.mag ?? 4.5) - 3.6) * 2.7);
      let color = "rgba(124, 224, 155, 0.78)";
      if (state.mapMode === "groups") {
        const cid = groupMap.get(ev.id);
        if (cid) {
          const idx = Math.max(0, parseInt(cid.replace(/\D/g, ""), 10) - 1) % GROUP_COLORS.length;
          color = GROUP_COLORS[idx];
        } else {
          color = "rgba(130, 150, 142, 0.25)";
        }
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();

      if (state.selectedEvent && state.selectedEvent.id === ev.id) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      hitPoints.push({ x: p.x, y: p.y, r, ev });
    }

    // İzmir marker
    const iz = proj(izmir.lon, izmir.lat, w, h);
    ctx.fillStyle = "#f5c26b";
    ctx.beginPath();
    ctx.arc(iz.x, iz.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "600 13px system-ui, sans-serif";
    ctx.fillText("İzmir", iz.x + 9, iz.y + 4);
  }

  canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let best = null, bestD = 18;
    for (const pt of hitPoints) {
      const d = Math.hypot(x - pt.x, y - pt.y);
      if (d < bestD + pt.r) { bestD = d; best = pt.ev; }
    }
    state.selectedEvent = best;
    updateDetail(best);
    draw();
  });

  const allBtn = el("button", {
    type: "button",
    class: `btn${state.mapMode === "all" ? " is-active" : ""}`,
    text: "Tüm Depremler",
    onClick: () => { state.mapMode = "all"; allBtn.classList.add("is-active"); grpBtn.classList.remove("is-active"); draw(); }
  });
  const grpBtn = el("button", {
    type: "button",
    class: `btn${state.mapMode === "groups" ? " is-active" : ""}`,
    text: "Yakın Olanları Renklendir",
    onClick: () => { state.mapMode = "groups"; grpBtn.classList.add("is-active"); allBtn.classList.remove("is-active"); draw(); }
  });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Son bir ayda dünyada olan gerçek depremler." }),
      el("p", { text: "Bu site depremi tahmin etmez. Gerçek deprem kayıtlarını sade bir haritada gösterir, sensör yerleşimini ve dalga hızını anlatır." })
    ]),
    el("section", { class: "grid-3" }, [
      el("div", { class: "stat" }, [
        el("span", { class: "stat-value", text: fmtNum(events.length) }),
        el("span", { class: "stat-label", text: "Gerçek deprem kaydı" })
      ]),
      el("div", { class: "stat" }, [
        el("span", { class: "stat-value", text: biggest ? fmtMag(biggest.mag) : "—" }),
        el("span", { class: "stat-label", text: "En büyük büyüklük" })
      ]),
      el("div", { class: "stat" }, [
        el("span", { class: "stat-value", text: nearest ? `${fmtNum(nearestKm)} km` : "—" }),
        el("span", { class: "stat-label", text: "İzmir’e en yakın deprem" })
      ])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row-between" }, [
        el("div", { class: "row" }, [allBtn, grpBtn]),
        el("span", { class: "stat-label", text: state.mapMode === "groups" ? `${groupCount} yakın grup bulundu` : "Noktalara tıkla" })
      ]),
      canvas,
      detail,
      el("div", { class: "legend" }, [
        el("span", {}, [el("span", { class: "dot", style: "background:#7ce09b;" }), "Gerçek deprem"]),
        el("span", {}, [el("span", { class: "dot", style: "background:#f5c26b;" }), "İzmir"])
      ])
    ])
  );

  updateDetail(state.selectedEvent || nearest);
  draw();
}

/* ---------- 2) SENSÖRLER ---------- */
function renderSensorTab(root) {
  const s = data.sensors;
  const g = s?.greedy;
  const b = s?.baseline;
  const canvas = el("canvas", { class: "map", width: 920, height: 460 });
  const msg = el("div", { class: "result" });

  function draw() {
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    drawWorld(ctx, data.worldMap, w, h);

    for (const ev of data.events) {
      const p = proj(ev.lon, ev.lat, w, h);
      ctx.fillStyle = "rgba(180, 200, 192, 0.25)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const list = state.sensorMode === "smart" ? (g?.selected || []) : (b?.selected || []);
    const ringColor = state.sensorMode === "smart" ? "#7ce09b" : "#f5c26b";
    for (let i = 0; i < list.length; i++) {
      const p = proj(list[i].lon, list[i].lat, w, h);
      ctx.fillStyle = state.sensorMode === "smart" ? "rgba(124,224,155,0.2)" : "rgba(245,194,107,0.2)";
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), p.x, p.y);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    if (g && b) {
      msg.textContent = state.sensorMode === "smart"
        ? `Akıllı dağıtım: 8 sensör yeni ${g.test_total} depremden ${g.test_covered} tanesini yakaladı.`
        : `Tek yere yığma: 8 sensör yeni ${b.test_total} depremden sadece ${b.test_covered} tanesini yakaladı.`;
    }
  }

  const smartBtn = el("button", {
    type: "button",
    class: `btn${state.sensorMode === "smart" ? " is-active" : ""}`,
    text: "Akıllı Dağıt",
    onClick: () => { state.sensorMode = "smart"; smartBtn.classList.add("is-active"); simpleBtn.classList.remove("is-active"); draw(); }
  });
  const simpleBtn = el("button", {
    type: "button",
    class: `btn${state.sensorMode === "simple" ? " is-active" : ""}`,
    text: "Tek Yere Yığ",
    onClick: () => { state.sensorMode = "simple"; simpleBtn.classList.add("is-active"); smartBtn.classList.remove("is-active"); draw(); }
  });

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Elimizde sadece 8 sensör olsa nereye koyarız?" }),
      el("p", { text: "Hepsini tek yere koyarsak başka yerdeki depremleri kaçırırız. İki düğmeye basıp farkı haritada gör." })
    ]),
    el("section", { class: "grid-2" }, [
      el("div", { class: "stat" }, [
        el("span", { class: "stat-value", text: g ? `${g.test_covered} / ${g.test_total}` : "—" }),
        el("span", { class: "stat-label", text: "Akıllı dağıtım yakaladı" })
      ]),
      el("div", { class: "stat" }, [
        el("span", { class: "stat-value", text: b ? `${b.test_covered} / ${b.test_total}` : "—" }),
        el("span", { class: "stat-label", text: "Tek yere yığmak yakaladı" })
      ])
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "row" }, [smartBtn, simpleBtn]),
      canvas,
      msg
    ])
  );
  draw();
}

/* ---------- 3) DALGA HIZI ---------- */
function renderWaveTab(root) {
  const choices = [...data.events].sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0)).slice(0, 12);
  if (!state.waveEventId && choices[0]) state.waveEventId = choices[0].id;

  const eqSel = el("select", {}, choices.map((ev) =>
    el("option", { value: ev.id, text: `${ev.place || "Deprem"} (Büyüklük ${fmtMag(ev.mag)})` })
  ));
  eqSel.value = state.waveEventId || "";

  const citySel = el("select", {}, CITIES.map((c) =>
    el("option", { value: c.id, text: c.name })
  ));
  citySel.value = state.waveCityId;

  const canvas = el("canvas", { class: "wave-canvas", width: 920, height: 220 });
  const msg = el("div", { class: "result" });
  const runBtn = el("button", { type: "button", class: "btn btn-primary", text: "Dalgayı Başlat" });

  function getInfo() {
    const ev = choices.find((e) => e.id === state.waveEventId) || choices[0];
    const city = CITIES.find((c) => c.id === state.waveCityId) || CITIES[0];
    const km = ev ? Math.max(10, haversineKm(ev.lat, ev.lon, city.lat, city.lon)) : 100;
    const fastSec = km / 6.0;
    const strongSec = km / 3.5;
    const gapSec = Math.max(0, strongSec - fastSec);
    return { ev, city, km, fastSec, strongSec, gapSec };
  }

  function updateMsg() {
    const info = getInfo();
    msg.textContent = `${info.city.name} şehrine uzaklık: ${fmtNum(info.km)} km. Hafif dalga ${fmtNum(info.fastSec)} saniyede, güçlü dalga ${fmtNum(info.strongSec)} saniyede ulaşır. Aradaki süre farkı: ${fmtNum(info.gapSec)} saniye.`;
  }

  function draw() {
    const info = getInfo();
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#0b1210";
    ctx.fillRect(0, 0, w, h);

    const x0 = 70, x1 = w - 70, span = x1 - x0;
    const yFast = 82, yStrong = 148;

    // Tracks
    ctx.strokeStyle = "#283a35";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, yFast); ctx.lineTo(x1, yFast); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0, yStrong); ctx.lineTo(x1, yStrong); ctx.stroke();

    const pFast = Math.min(1, state.waveSec / Math.max(1, info.fastSec));
    const pStrong = Math.min(1, state.waveSec / Math.max(1, info.strongSec));

    // Progress bars
    ctx.strokeStyle = "#6fd3cc";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, yFast); ctx.lineTo(x0 + span * pFast, yFast); ctx.stroke();

    ctx.strokeStyle = "#f5c26b";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, yStrong); ctx.lineTo(x0 + span * pStrong, yStrong); ctx.stroke();

    // Moving dots
    ctx.fillStyle = "#6fd3cc";
    ctx.beginPath(); ctx.arc(x0 + span * pFast, yFast, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f5c26b";
    ctx.beginPath(); ctx.arc(x0 + span * pStrong, yStrong, 9, 0, Math.PI * 2); ctx.fill();

    // Plain labels (zero overlap)
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillStyle = "#6fd3cc";
    ctx.fillText(`Hafif dalga (${fmtNum(info.fastSec)} sn)`, x0, yFast - 20);
    ctx.fillStyle = "#f5c26b";
    ctx.fillText(`Güçlü dalga (${fmtNum(info.strongSec)} sn)`, x0, yStrong - 20);

    ctx.fillStyle = "#9eb2aa";
    ctx.fillText("Deprem yeri", x0, 196);
    ctx.textAlign = "right";
    ctx.fillText(info.city.name, x1, 196);
    ctx.textAlign = "left";
  }

  function start() {
    stopWave();
    state.waveSec = 0;
    const info = getInfo();
    const speed = Math.max(info.strongSec / 4.2, 2);
    function tick() {
      state.waveSec += 0.016 * speed;
      draw();
      if (state.waveSec >= info.strongSec * 1.02) {
        state.waveTimer = null;
        runBtn.textContent = "Tekrar Başlat";
        return;
      }
      state.waveTimer = requestAnimationFrame(tick);
    }
    runBtn.textContent = "Yarışıyor…";
    state.waveTimer = requestAnimationFrame(tick);
  }

  eqSel.addEventListener("change", () => { stopWave(); state.waveEventId = eqSel.value; state.waveSec = 0; runBtn.textContent = "Dalgayı Başlat"; updateMsg(); draw(); });
  citySel.addEventListener("change", () => { stopWave(); state.waveCityId = citySel.value; state.waveSec = 0; runBtn.textContent = "Dalgayı Başlat"; updateMsg(); draw(); });
  runBtn.addEventListener("click", start);

  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Deprem olduktan sonra dalgalar şehre kaç saniyede gelir?" }),
      el("p", { text: "Bu tahmin değildir. Deprem başladıktan sonra hafif dalga hızlı, güçlü dalga daha yavaş ilerler. İkisinin arasındaki süre farkını burada görebilirsin." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "grid-2" }, [
        el("label", { class: "field" }, ["Bir deprem seç", eqSel]),
        el("label", { class: "field" }, ["Bir şehir seç", citySel])
      ]),
      el("div", { class: "row" }, [runBtn]),
      canvas,
      msg
    ])
  );

  updateMsg();
  draw();
}

/* ---------- 4) HAKKINDA ---------- */
function renderAboutTab(root) {
  root.replaceChildren(
    el("section", { class: "intro" }, [
      el("h1", { text: "Bu site ne yapar, ne yapmaz?" }),
      el("p", { text: "Dört kısa soruda her şey." })
    ]),
    el("section", { class: "card" }, [
      el("div", { class: "qa" }, [
        el("h3", { text: "1. Bu site depremi önceden tahmin eder mi?" }),
        el("p", { text: "Hayır. Depremin ne zaman olacağını kimse önceden bilemez. Bu site sadece geçmişte olmuş gerçek depremleri inceleyip dalga hızını ve sensör yerlerini gösterir." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "2. O zaman erken uyarı nedir?" }),
        el("p", { text: "Deprem başladıktan sonra önce hızlı ve hafif bir dalga, ardından daha yavaş ama güçlü bir dalga gelir. İlk dalga algılanınca aradaki saniye farkı kadar hazırlık zamanı kalır." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "3. Sensörleri neden tek yere yığmıyoruz?" }),
        el("p", { text: "Elinde sınırlı sensör varsa hepsini aynı bölgeye koymak başka yerdeki depremleri kaçırmana yol açar. Akıllı dağıtım daha çok depremi yakalar." })
      ]),
      el("div", { class: "qa" }, [
        el("h3", { text: "4. Veriler gerçek mi?" }),
        el("p", { text: "Evet. Tüm depremler ve dünya haritası herkesin erişebildiği resmi açık bilim kaynaklarından alınmıştır. Kaynak kodları GitHub üzerinde açıktır." }),
        el("p", { style: "margin-top:8px;" }, [
          el("a", { class: "link", href: "https://github.com/batuhanerbenn03/telluric", target: "_blank", rel: "noopener noreferrer", text: "GitHub sayfasını aç →" })
        ])
      ])
    ])
  );
}

function render() {
  const root = document.getElementById("view");
  if (!root) return;
  if (state.tab === "harita") renderMapTab(root);
  else if (state.tab === "sensor") renderSensorTab(root);
  else if (state.tab === "dalga") renderWaveTab(root);
  else renderAboutTab(root);
}

async function init() {
  document.querySelectorAll(".tab").forEach((b) => {
    b.addEventListener("click", () => setTab(b.dataset.tab));
  });

  const hash = (location.hash || "").replace("#", "");
  if (["harita", "sensor", "dalga", "hakkinda"].includes(hash)) {
    state.tab = hash;
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === hash));
  }

  const [catRes, mapRes, grpRes, senRes] = await Promise.allSettled([
    fetch("./static-api/catalog.json").then((r) => r.json()),
    fetch("./static-api/map_world.json").then((r) => r.json()),
    fetch("./static-api/strata_balanced.json").then((r) => r.json()),
    fetch("./static-api/aperture_group_k8_r250.json").then((r) => r.json())
  ]);

  if (catRes.status === "fulfilled") data.events = catRes.value?.data?.events || [];
  if (mapRes.status === "fulfilled") data.worldMap = mapRes.value?.data || null;
  if (grpRes.status === "fulfilled") data.groups = grpRes.value?.data || null;
  if (senRes.status === "fulfilled") data.sensors = senRes.value?.data || null;

  render();
}

init();
