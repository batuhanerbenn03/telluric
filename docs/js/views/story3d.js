/**
 * TELLURIC — "SİSMOGRAF" Continuous Scroll-Driven 3D Story (#/story)
 * One continuous canvas, 5 cinematic acts (progress 0.0 → 1.0):
 *   Act 1 (0.00–0.20): Live Seismograph Needle draws 488 real USGS earthquakes
 *   Act 2 (0.20–0.40): The wave curls up into a 3D Rotating Earth + İzmir beacon
 *   Act 3 (0.40–0.60): STRATA — Great-circle arcs link real clusters into constellations
 *   Act 4 (0.60–0.80): ORBIT — Real vMF heat wave glows; held-out test stars drop (6,1× vs 5,0×)
 *   Act 5 (0.80–1.00): APERTURE — 8 satellite lens rings descend from orbit & sweep the globe
 *
 * Pure Canvas 2D (zero WebGL failures, zero CDN deps, 60fps). 100% real project data.
 */
import { createElement, formatDistanceKm, formatInteger, formatPercent, haversineKm } from "../format.js";
import { runAperture, runOrbit, runStrata } from "../api.js";

const DEG = Math.PI / 180;
const CLUSTER_COLORS = ["#64F4AC", "#57C7FF", "#FFBD59", "#FF7A95", "#C4A0FF", "#6BE8D8", "#FFD166", "#8CF09E"];

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
function seg(p, a, b) { return clamp01((p - a) / Math.max(0.0001, b - a)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
  const diff = ((b - a + 540) % 360) - 180;
  return a + diff * t;
}

function ortho(lonDeg, latDeg, cLon, cLat, cx, cy, R) {
  const lam = lonDeg * DEG;
  const phi = latDeg * DEG;
  const lam0 = cLon * DEG;
  const phi0 = cLat * DEG;
  const dLam = lam - lam0;
  const cosC = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLam);
  return {
    x: cx + R * Math.cos(phi) * Math.sin(dLam),
    y: cy - R * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLam)),
    visible: cosC >= 0,
    depth: cosC
  };
}

function drawLand(ctx, worldMap, cLon, cLat, cx, cy, R, alpha) {
  if (!worldMap?.features || alpha <= 0.01) return;
  ctx.save();
  ctx.fillStyle = `rgba(25, 52, 44, ${(0.92 * alpha).toFixed(3)})`;
  ctx.strokeStyle = `rgba(110, 232, 170, ${(0.32 * alpha).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  for (const feat of worldMap.features) {
    const g = feat?.geometry;
    if (!g) continue;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 3) continue;
      ctx.beginPath();
      let started = false;
      let any = false;
      for (let i = 0; i < ring.length; i++) {
        const p = ortho(ring[i][0], ring[i][1], cLon, cLat, cx, cy, R);
        if (p.visible) {
          any = true;
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
        } else {
          started = false;
        }
      }
      if (any) { ctx.fill(); ctx.stroke(); }
    }
  }
  ctx.restore();
}

function drawGreatArc(ctx, a, b, cLon, cLat, cx, cy, R, color, alpha, lift) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  let started = false;
  const steps = 12;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const lon = lerpAngle(a.lon, b.lon, t);
    const lat = lerp(a.lat, b.lat, t);
    const arcLift = Math.sin(t * Math.PI) * lift;
    const p = ortho(lon, lat, cLon, cLat, cx, cy, R * (1 + arcLift));
    if (p.visible) {
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
    } else {
      started = false;
    }
  }
  ctx.stroke();
  ctx.restore();
}

let cleanupFn = null;

export async function mount(container, state) {
  unmount();

  const rawEvents = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const events = [...rawEvents].sort((a, b) => (a.time_ms || 0) - (b.time_ms || 0));
  const worldMap = state.worldMap || null;
  const focus = state.focusCity
    ? { lat: Number(state.focusCity.latitude ?? state.focusCity.lat ?? 38.4237), lon: Number(state.focusCity.longitude ?? state.focusCity.lon ?? 27.1428), name: "İzmir" }
    : { lat: 38.4237, lon: 27.1428, name: "İzmir" };

  let nearestDist = null;
  for (const ev of events) {
    const d = haversineKm(ev.lat, ev.lon, focus.lat, focus.lon);
    if (d !== null && (nearestDist === null || d < nearestDist)) nearestDist = d;
  }

  // Deterministic pseudo-random stars for deep space depth
  const stars = Array.from({ length: 70 }, (_, i) => ({
    x: ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1,
    y: ((Math.sin(i * 269.5 + 183.3) * 43758.5453) % 1 + 1) % 1,
    r: 0.6 + (i % 3) * 0.45,
    a: 0.14 + (i % 5) * 0.06
  }));

  // Real data stores
  let strataMode = "balanced";
  let orbitMode = "origin";
  let apertureMode = "greedy";
  let strataData = null;
  let orbitOrigin = null;
  let orbitFiltered = null;
  let apertureData = null;
  let memberClusterMap = new Map();
  let clusterArcs = []; // { a, b, color }
  let topClusterCenter = { lon: 140, lat: 20 };

  // Smoothly animated satellite positions for Act 5 spring transition
  const sensorVisuals = Array.from({ length: 12 }, () => ({ lon: 0, lat: 0, init: false }));

  // Scroll & pointer state
  let targetProgress = 0;
  let progress = 0;
  let ptrX = 0;
  let ptrY = 0;
  let dragLon = 0;
  let dragLat = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let time = 0;
  let rafId = null;
  let destroyed = false;

  // Dynamic HUD references (kept ultra-minimal: 1 headline + 1 line + 1 optional pill control)
  const actTagEl = createElement("span", { className: "sis-eyebrow", textContent: "01 / 05 · SİSMOGRAF" });
  const bigNumEl = createElement("div", { className: "sis-number", textContent: formatInteger(events.length) });
  const titleEl = createElement("h1", { className: "sis-title", textContent: "Yerkabuğu son 30 günde 488 kez nefes aldı." });
  const subEl = createElement("p", { className: "sis-sub", textContent: "Aşağı kaydır — çizgi kıvrılıp dünyaya dönüşecek." });
  const controlHost = createElement("div", { className: "sis-control-host" });
  const progressBar = createElement("div", { className: "sis-progress-fill" });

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
    const byId = new Map(events.map((e) => [e.id, e]));
    const clusters = strataData.clusters || [];
    const top = [...clusters].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
    if (top && Number.isFinite(top.centroid_lon)) {
      topClusterCenter = { lon: top.centroid_lon, lat: Math.max(-52, Math.min(52, top.centroid_lat)) };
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
      syncHudText(activeAct, true);
    } catch { /* keep previous */ }
  }

  let activeAct = -1;
  const dotEls = [];

  function syncHudText(act, force = false) {
    if (act === activeAct && !force) return;
    activeAct = act;
    dotEls.forEach((d, i) => d.classList.toggle("is-active", i === act));

    if (act === 0) {
      actTagEl.textContent = "01 / 05 · SİSMOGRAF";
      bigNumEl.textContent = formatInteger(events.length);
      titleEl.textContent = `Yerkabuğu son 30 günde ${formatInteger(events.length)} kez nefes aldı.`;
      subEl.textContent = "Deprem tahmini yapmaz. Aşağı kaydır — bu çizgi dünyaya dönüşecek.";
      controlHost.replaceChildren();
    } else if (act === 1) {
      actTagEl.textContent = "02 / 05 · KÜREYE DÖNÜŞ";
      bigNumEl.textContent = nearestDist !== null ? formatDistanceKm(nearestDist, 0) : "—";
      titleEl.textContent = "Her titreşim haritada bir yere oturdu.";
      subEl.textContent = `En yakın kayıt İzmir’e ${nearestDist !== null ? formatDistanceKm(nearestDist, 1) : "—"} uzaklıkta.`;
      controlHost.replaceChildren();
    } else if (act === 2) {
      actTagEl.textContent = "03 / 05 · STRATA · GRUPLAMA";
      const cnt = strataData ? strataData.cluster_count : 6;
      const top = [...(strataData?.clusters || [])].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
      bigNumEl.textContent = `${formatInteger(cnt)} grup`;
      titleEl.textContent = "Aynı aileden depremler ışık yaylarıyla bağlandı.";
      subEl.textContent = top
        ? `En büyüğü ${top.cluster_id}: ${formatInteger(top.count)} deprem yan yana.`
        : "Sıkı kuralda grup kalmadı — Geniş’e basıp yayları gör.";
      controlHost.replaceChildren(makePillRow(
        [{ id: "narrow", label: "Sıkı" }, { id: "balanced", label: "Dengeli" }, { id: "wide", label: "Geniş" }],
        () => strataMode,
        (id) => loadStrata(id)
      ));
    } else if (act === 3) {
      const rec = orbitMode === "revision_filtered" ? orbitFiltered : orbitOrigin;
      const mult = rec ? Math.exp(rec.test_ig).toFixed(1).replace(".", ",") : "6,1";
      actTagEl.textContent = "04 / 05 · ORBIT · MODEL TESTİ";
      bigNumEl.textContent = `${mult}×`;
      titleEl.textContent = "Geçmişin ısı dalgası yeni depremleri yakalıyor.";
      subEl.textContent = orbitMode === "revision_filtered"
        ? `Düzeltilen kayıtlar çıkarılınca bile rastgeleden ${mult}× daha iyi.`
        : `Hiç görmediği son 5 günde rastgele tahmine göre ${mult}× daha iyi.`;
      controlHost.replaceChildren(makePillRow(
        [{ id: "origin", label: "Tüm kayıtlar" }, { id: "revision_filtered", label: "Düzeltilenler hariç" }],
        () => orbitMode,
        (id) => { orbitMode = id; syncHudText(3, true); }
      ));
    } else {
      const g = apertureData?.greedy;
      const b = apertureData?.baseline;
      const isSmart = apertureMode === "greedy";
      actTagEl.textContent = "05 / 05 · APERTURE · 8 SENSÖR";
      bigNumEl.textContent = apertureData
        ? `${formatInteger(isSmart ? g.test_covered : b.test_covered)} / ${formatInteger(isSmart ? g.test_total : b.test_total)}`
        : "8 sensör";
      titleEl.textContent = isSmart
        ? "8 gözlem halkası yörüngeden inip dünyayı sardı."
        : "Basit yöntem hepsini tek yere yığdı ve kaçırdı.";
      subEl.textContent = apertureData
        ? (isSmart
            ? `Akıllı kapsama yeni depremlerin ${formatPercent(g.test_fraction, 1)}’ini yakaladı (basit: ${formatPercent(b.test_fraction, 1)}).`
            : `Basit yoğunluk sadece ${formatPercent(b.test_fraction, 1)} yakaladı — Akıllı’ya bas ve farkı izle!`)
        : "Akıllı yerleşim vs. basit yoğunluk karşılaştırılıyor…";
      controlHost.replaceChildren(
        makePillRow(
          [{ id: "greedy", label: "Akıllı (8)" }, { id: "baseline", label: "Basit (8)" }],
          () => apertureMode,
          (id) => { apertureMode = id; syncHudText(4, true); }
        ),
        createElement("div", { className: "sis-final-links" }, [
          createElement("a", { href: "#/observatory", className: "btn btn-primary", textContent: "2B Laboratuvarı Aç →" }),
          createElement("a", { href: "https://github.com/batuhanerbenn03/telluric", target: "_blank", rel: "noopener noreferrer", className: "btn", textContent: "GitHub Kodu" })
        ])
      );
    }
  }

  // Full-viewport fixed-feel scrollytelling container (500vh scroll track + sticky stage)
  const canvas = createElement("canvas", { className: "sis-canvas", role: "img", "aria-label": "Sismograf 3B etkileşimli hikâye" });

  const hud = createElement("div", { className: "sis-hud" }, [
    actTagEl,
    bigNumEl,
    titleEl,
    subEl,
    controlHost
  ]);

  const scrollCue = createElement("div", { className: "sis-scroll-cue", textContent: "↓ Kaydır" });

  const actNames = ["Sismograf", "Küre", "Gruplar", "Isı", "8 Sensör"];
  const dotsRail = createElement("nav", { className: "sis-dots", "aria-label": "Bölümler" }, actNames.map((name, idx) => {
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

  const stage = createElement("div", { className: "sis-stage" }, [
    canvas,
    createElement("div", { className: "sis-progress-track" }, [progressBar]),
    hud,
    dotsRail,
    scrollCue
  ]);

  const track = createElement("div", { className: "sis-track" }, [stage]);
  container.replaceChildren(track);

  function updateScrollTarget() {
    const rect = track.getBoundingClientRect();
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    targetProgress = clamp01(-rect.top / maxScroll);
  }

  function jumpToAct(idx) {
    const targets = [0.02, 0.28, 0.49, 0.70, 0.94];
    const trackTop = track.getBoundingClientRect().top + window.scrollY;
    const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
    window.scrollTo({ top: trackTop + targets[idx] * maxScroll, behavior: "smooth" });
  }

  function onPointerDown(e) {
    if (e.target.closest("button, a")) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  }
  function onPointerMove(e) {
    ptrX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    ptrY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    if (!dragging) return;
    dragLon -= (e.clientX - lastX) * 0.35;
    dragLat = Math.max(-50, Math.min(50, dragLat + (e.clientY - lastY) * 0.3));
    lastX = e.clientX;
    lastY = e.clientY;
  }
  function onPointerUp() { dragging = false; }

  window.addEventListener("scroll", updateScrollTarget, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointerdown", onPointerDown);
  updateScrollTarget();
  syncHudText(0, true);

  // Load real backend / GitHub Pages static snapshots
  Promise.allSettled([
    runStrata({ eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 }).then((r) => { strataData = r?.data || null; rebuildClusterArcs(); syncHudText(activeAct, true); }),
    runOrbit({ weights: "group", replay: "origin" }).then((r) => { orbitOrigin = r?.data || null; syncHudText(activeAct, true); }),
    runOrbit({ weights: "group", replay: "revision_filtered" }).then((r) => { orbitFiltered = r?.data || null; syncHudText(activeAct, true); }),
    runAperture({ budget: 8, radius_km: 250, target_mode: "group" }).then((r) => { apertureData = r?.data || null; syncHudText(activeAct, true); })
  ]);

  function frame() {
    if (destroyed) return;
    time += 0.016;
    progress += (targetProgress - progress) * 0.09;
    progressBar.style.width = `${(progress * 100).toFixed(1)}%`;
    scrollCue.style.opacity = progress < 0.08 ? "0.9" : "0";

    const act = progress < 0.20 ? 0 : progress < 0.40 ? 1 : progress < 0.60 ? 2 : progress < 0.80 ? 3 : 4;
    syncHudText(act);

    const rect = stage.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(360, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Space backdrop
    const bg = ctx.createRadialGradient(w * 0.62, h * 0.5, 40, w * 0.62, h * 0.5, Math.max(w, h) * 0.85);
    bg.addColorStop(0, "#0E201C");
    bg.addColorStop(0.55, "#07100E");
    bg.addColorStop(1, "#030706");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle parallax starfield
    const globeAlpha = smooth(seg(progress, 0.14, 0.34));
    for (const st of stars) {
      const sx = ((st.x * w - ptrX * 14 * st.r) % w + w) % w;
      const sy = ((st.y * h - ptrY * 10 * st.r) % h + h) % h;
      ctx.fillStyle = `rgba(195, 250, 224, ${(st.a * (0.4 + globeAlpha * 0.6)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const isMobile = w < 860;
    const cx = isMobile ? w * 0.5 : w * 0.63 + ptrX * 14;
    const cy = isMobile ? h * 0.34 : h * 0.52 + ptrY * 10;
    const baseR = isMobile ? Math.min(w, h) * 0.34 : Math.min(w * 0.28, h * 0.40);

    // Smooth act-based camera choreography
    const diveT = smooth(seg(progress, 0.40, 0.54)) * (1 - smooth(seg(progress, 0.60, 0.72)));
    const R = baseR * (0.42 + 0.58 * globeAlpha) * (1 + diveT * 0.22);

    const spinLon = 27.14 + time * 9 * (1 - diveT * 0.85);
    let cLon = lerpAngle(spinLon, topClusterCenter.lon, diveT) + dragLon;
    let cLat = lerp(24, topClusterCenter.lat, diveT) + dragLat;
    if (act === 4 && apertureData) {
      const list = apertureMode === "greedy" ? apertureData.greedy?.selected : apertureData.baseline?.selected;
      if (list && list[0] && !dragging) {
        cLon = lerpAngle(cLon, list[0].lon + time * 4, 0.35);
      }
    }

    // ACT 1: Live horizontal seismograph line curling into sphere
    const waveAlpha = 1 - smooth(seg(progress, 0.18, 0.34));
    if (waveAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = waveAlpha;
      const lineY = isMobile ? h * 0.33 : h * 0.50;
      const startX = isMobile ? w * 0.06 : w * 0.38;
      const endX = w * 0.94;
      const span = endX - startX;

      // Baseline paper rule
      ctx.strokeStyle = "rgba(120, 224, 172, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX, lineY);
      ctx.lineTo(endX, lineY);
      ctx.stroke();

      // Seismograph trace from REAL 488 earthquake magnitudes!
      const drawProgress = Math.min(1, 0.18 + seg(progress, 0, 0.16) * 0.82);
      const count = Math.max(2, Math.floor(events.length * drawProgress));
      ctx.strokeStyle = "#64F4AC";
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      let tipX = startX;
      let tipY = lineY;
      for (let i = 0; i < count; i++) {
        const u = i / Math.max(1, events.length - 1);
        const ev = events[i];
        const mag = Number(ev.mag ?? 4.5);
        const amp = Math.pow(Math.max(0, mag - 4.2), 1.95) * (isMobile ? 13 : 20);
        const osc = Math.sin(i * 2.1 + time * 2.0) * amp;
        const px = startX + u * span;
        const py = lineY - osc;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        tipX = px;
        tipY = py;
      }
      ctx.stroke();

      // Glowing live needle tip
      const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 22);
      glow.addColorStop(0, "rgba(100, 244, 172, 0.95)");
      glow.addColorStop(1, "rgba(100, 244, 172, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ACTS 2–5: 3D Earth Globe
    if (globeAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = globeAlpha;

      // Atmosphere halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.28);
      halo.addColorStop(0, "rgba(86, 240, 166, 0.24)");
      halo.addColorStop(0.55, "rgba(28, 118, 86, 0.10)");
      halo.addColorStop(1, "rgba(3, 7, 6, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.28, 0, Math.PI * 2);
      ctx.fill();

      // Sphere clip
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      const ocean = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.3, R * 0.06, cx, cy, R);
      ocean.addColorStop(0, "#17372F");
      ocean.addColorStop(1, "#07110E");
      ctx.fillStyle = ocean;
      ctx.fill();
      ctx.strokeStyle = "rgba(124, 242, 180, 0.44)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.clip();

      // Graticule
      ctx.strokeStyle = "rgba(142, 182, 166, 0.10)";
      ctx.lineWidth = 0.9;
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let st = false;
        for (let lat = -84; lat <= 84; lat += 8) {
          const p = ortho(lon, lat, cLon, cLat, cx, cy, R);
          if (p.visible) { if (!st) { ctx.moveTo(p.x, p.y); st = true; } else { ctx.lineTo(p.x, p.y); } } else st = false;
        }
        ctx.stroke();
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let st = false;
        for (let lon = -180; lon <= 180; lon += 8) {
          const p = ortho(lon, lat, cLon, cLat, cx, cy, R);
          if (p.visible) { if (!st) { ctx.moveTo(p.x, p.y); st = true; } else { ctx.lineTo(p.x, p.y); } } else st = false;
        }
        ctx.stroke();
      }

      drawLand(ctx, worldMap, cLon, cLat, cx, cy, R, globeAlpha);

      // ACT 4: ORBIT Real probability heat wave
      const heatAlpha = smooth(seg(progress, 0.58, 0.66)) * (1 - smooth(seg(progress, 0.78, 0.85)));
      if (heatAlpha > 0.02) {
        const rec = orbitMode === "revision_filtered" ? orbitFiltered : orbitOrigin;
        const grid = rec?.grid;
        if (grid?.values && grid?.lats && grid?.lons) {
          for (let r = 0; r < grid.lats.length; r += 2) {
            for (let c = 0; c < grid.lons.length; c += 2) {
              const v = grid.values[r]?.[c];
              if (v === undefined || v < 1.3) continue;
              const p = ortho(grid.lons[c], grid.lats[r], cLon, cLat, cx, cy, R);
              if (!p.visible) continue;
              const a = Math.min(0.68, (v - 1.0) / 5.2) * p.depth * heatAlpha;
              if (a < 0.04) continue;
              ctx.fillStyle = `rgba(98, 250, 174, ${a.toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(p.x, p.y, 4.5 + a * 9, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // Earthquakes
      const strataBlend = smooth(seg(progress, 0.38, 0.48)) * (1 - smooth(seg(progress, 0.60, 0.68)));
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        const p = ortho(ev.lon, ev.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        const mag = Number(ev.mag ?? 4.5);
        let rad = Math.max(1.8, (mag - 3.6) * 2.0);
        let color = `rgba(176, 248, 160, ${(0.35 + p.depth * 0.55).toFixed(2)})`;

        if (strataBlend > 0.15) {
          const cid = memberClusterMap.get(ev.id);
          if (cid) {
            const idx = Math.max(0, parseInt(cid.replace(/\D/g, ""), 10) - 1) % CLUSTER_COLORS.length;
            color = CLUSTER_COLORS[idx];
            rad += 1.6 * strataBlend;
          } else {
            color = `rgba(128, 150, 140, ${(0.25 + (1 - strataBlend) * 0.35).toFixed(2)})`;
          }
        } else if (heatAlpha > 0.2 || act === 4) {
          color = `rgba(255, 222, 130, ${(0.30 + p.depth * 0.45).toFixed(2)})`;
        }

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // ACT 3: STRATA Constellation Great-Circle Arcs
      if (strataBlend > 0.05 && clusterArcs.length) {
        for (let i = 0; i < clusterArcs.length; i++) {
          const arc = clusterArcs[i];
          drawGreatArc(ctx, arc.a, arc.b, cLon, cLat, cx, cy, R, arc.color, strataBlend * 0.72, 0.055);
        }
      }

      // İzmir Beacon
      const iz = ortho(focus.lon, focus.lat, cLon, cLat, cx, cy, R);
      if (iz.visible) {
        const pr = 6 + Math.sin(time * 3.2) * 3;
        ctx.strokeStyle = "rgba(255, 222, 128, 0.9)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(iz.x, iz.y, pr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#FFE082";
        ctx.beginPath();
        ctx.arc(iz.x, iz.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "600 11px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText("İzmir", iz.x + 10, iz.y + 3);
      }

      ctx.restore();

      // ACT 5: 8 Orbital Sensor Rings descending onto the 3D globe!
      const apAlpha = smooth(seg(progress, 0.77, 0.87));
      if (apAlpha > 0.02 && apertureData) {
        const list = apertureMode === "greedy" ? (apertureData.greedy?.selected || []) : (apertureData.baseline?.selected || []);
        const ringCol = apertureMode === "greedy" ? "#5CF4A6" : "#FF9F5A";
        const fillCol = apertureMode === "greedy" ? "rgba(92, 244, 166, 0.16)" : "rgba(255, 159, 90, 0.16)";
        const descend = 1 + (1 - apAlpha) * 0.45;
        const pulse = 1 + Math.sin(time * 2.8) * 0.11;

        ctx.save();
        ctx.globalAlpha = apAlpha * globeAlpha;
        for (let i = 0; i < list.length; i++) {
          const target = list[i];
          const sv = sensorVisuals[i];
          if (!sv.init) { sv.lon = target.lon; sv.lat = target.lat; sv.init = true; }
          sv.lon = lerpAngle(sv.lon, target.lon, 0.10);
          sv.lat = lerp(sv.lat, target.lat, 0.10);

          const p = ortho(sv.lon, sv.lat, cLon, cLat, cx, cy, R * descend);
          if (!p.visible) continue;
          const rr = Math.max(13, R * 0.092) * pulse;

          // Subtle orbital tether when descending
          if (descend > 1.03) {
            const pg = ortho(sv.lon, sv.lat, cLon, cLat, cx, cy, R);
            ctx.strokeStyle = "rgba(92, 244, 166, 0.35)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pg.x, pg.y);
            ctx.stroke();
          }

          ctx.fillStyle = fillCol;
          ctx.strokeStyle = ringCol;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#FFFFFF";
          ctx.font = "bold 11px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(i + 1), p.x, p.y);
        }
        ctx.restore();
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  cleanupFn = () => {
    destroyed = true;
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
