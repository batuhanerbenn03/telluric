/**
 * TELLURIC — Interactive 3D Scrollytelling Experience (#/story)
 * Pure Canvas 2D Orthographic 3D Earth Globe (zero WebGL failures, zero CDN deps, 60fps).
 * Uses 100% real USGS events (SRC-01), Natural Earth 110m (SRC-04), STRATA, ORBIT, and APERTURE data.
 */
import { createElement, formatDistanceKm, formatInteger, formatPercent, haversineKm } from "../format.js";
import { runAperture, runOrbit, runStrata } from "../api.js";

const DEG = Math.PI / 180;
const CLUSTER_COLORS = ["#66F0A8", "#5CC8FF", "#FFBD59", "#FF7A90", "#C19CFF", "#7CE8D8", "#FFD166", "#80ED99"];

function orthoProject(lonDeg, latDeg, cLon, cLat, cx, cy, R) {
  const lam = lonDeg * DEG;
  const phi = latDeg * DEG;
  const lam0 = cLon * DEG;
  const phi0 = cLat * DEG;
  const dLam = lam - lam0;
  const cosC = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(dLam);
  const x = cx + R * Math.cos(phi) * Math.sin(dLam);
  const y = cy - R * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(dLam));
  return { x, y, visible: cosC >= 0, depth: cosC };
}

function shortestAngleLerp(a, b, t) {
  let diff = ((b - a + 540) % 360) - 180;
  return a + diff * t;
}

function drawWorldRings(ctx, worldMap, cLon, cLat, cx, cy, R) {
  const features = worldMap?.features || [];
  ctx.fillStyle = "rgba(31, 62, 52, 0.92)";
  ctx.strokeStyle = "rgba(116, 224, 168, 0.28)";
  ctx.lineWidth = 0.8;

  for (const feat of features) {
    const geom = feat?.geometry;
    if (!geom) continue;
    const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.type === "MultiPolygon" ? geom.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 3) continue;
      ctx.beginPath();
      let started = false;
      let anyVisible = false;
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const p = orthoProject(lon, lat, cLon, cLat, cx, cy, R);
        if (p.visible) {
          anyVisible = true;
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
        } else {
          started = false;
        }
      }
      if (anyVisible) {
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}

let cleanupFn = null;

export async function mount(container, state) {
  unmount();

  const events = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const worldMap = state.worldMap || null;
  const focus = state.focusCity
    ? { lat: Number(state.focusCity.latitude ?? state.focusCity.lat ?? 38.4237), lon: Number(state.focusCity.longitude ?? state.focusCity.lon ?? 27.1428), name: "İzmir" }
    : { lat: 38.4237, lon: 27.1428, name: "İzmir" };

  let nearestDist = null;
  for (const ev of events) {
    const d = haversineKm(ev.lat, ev.lon, focus.lat, focus.lon);
    if (d !== null && (nearestDist === null || d < nearestDist)) nearestDist = d;
  }

  // Interactive story state
  let chapter = 0;
  let strataMode = "balanced"; // "narrow" | "balanced" | "wide"
  let orbitMode = "origin";    // "origin" | "revision_filtered"
  let apertureMode = "greedy"; // "greedy" | "baseline"
  let strataData = null;
  let orbitOrigin = null;
  let orbitFiltered = null;
  let apertureData = null;
  let memberClusterMap = new Map();

  // Camera state (smoothly lerped)
  let cLon = 27.14;
  let cLat = 26.0;
  let targetLon = 27.14;
  let targetLat = 26.0;
  let zoom = 1.0;
  let targetZoom = 1.0;
  let autoSpin = true;
  let dragging = false;
  let lastDragX = 0;
  let lastDragY = 0;
  let rafId = null;
  let destroyed = false;
  let pulsePhase = 0;

  // Build chapter DOM helpers
  const strataStatEl = createElement("div", { className: "story-big-stat", textContent: "6 grup" });
  const strataSubEl = createElement("p", { className: "story-stat-sub", textContent: "En kalabalık grup hesaplanıyor…" });
  const orbitStatEl = createElement("div", { className: "story-big-stat", textContent: "6,1×" });
  const orbitSubEl = createElement("p", { className: "story-stat-sub", textContent: "Rastgele tahmine göre çok daha isabetli." });
  const apertureStatEl = createElement("div", { className: "story-big-stat", textContent: "%12,1" });
  const apertureSubEl = createElement("p", { className: "story-stat-sub", textContent: "Basit yöntemle karşılaştırılıyor…" });

  function updateStrataUI() {
    if (!strataData) return;
    memberClusterMap = new Map();
    for (const m of strataData.members || []) {
      if (m.cluster_id) memberClusterMap.set(m.event_id, m.cluster_id);
    }
    const clusters = strataData.clusters || [];
    const top = [...clusters].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
    strataStatEl.textContent = `${formatInteger(strataData.cluster_count)} grup`;
    strataSubEl.textContent = top
      ? `En büyüğü ${top.cluster_id}: ${formatInteger(top.count)} deprem yan yana! (M ${Number(top.max_mag).toFixed(1).replace(".", ",")})`
      : "Bu kadar sıkı kuralda grup oluşmadı — 'Geniş'e basıp gör!";
    if (chapter === 1 && top && Number.isFinite(top.centroid_lon) && Number.isFinite(top.centroid_lat)) {
      targetLon = top.centroid_lon;
      targetLat = Math.max(-55, Math.min(55, top.centroid_lat));
      targetZoom = 1.28;
      autoSpin = false;
    }
  }

  function updateOrbitUI() {
    const rec = orbitMode === "revision_filtered" ? orbitFiltered : orbitOrigin;
    if (!rec) return;
    const mult = Math.exp(rec.test_ig).toFixed(1).replace(".", ",");
    orbitStatEl.textContent = `${mult}× daha iyi`;
    orbitSubEl.textContent = orbitMode === "revision_filtered"
      ? `Sonradan düzeltilen kayıtlar çıkarılınca bile ${mult}× başarı korundu.`
      : `Model hiç görmediği son 5 günün ${formatInteger(rec.test_count)} depremini rastgele tahmine göre ${mult}× iyi buldu.`;
  }

  function updateApertureUI() {
    if (!apertureData) return;
    const g = apertureData.greedy;
    const b = apertureData.baseline;
    if (apertureMode === "greedy") {
      apertureStatEl.textContent = `${formatInteger(g.test_covered)} / ${formatInteger(g.test_total)}`;
      apertureSubEl.textContent = `Akıllı yerleşim yeni depremlerin ${formatPercent(g.test_fraction, 1)}’ini yakaladı. (Basit yöntem: ${formatInteger(b.test_covered)})`;
    } else {
      apertureStatEl.textContent = `${formatInteger(b.test_covered)} / ${formatInteger(b.test_total)}`;
      apertureSubEl.textContent = `Basit yoğunluk sadece ${formatPercent(b.test_fraction, 1)} yakaladı! ‘Akıllı Kapsama’ya bas ve farkı gör.`;
    }
  }

  async function loadStrataMode(mode) {
    strataMode = mode;
    const preset = mode === "narrow"
      ? { eps_km: 50, eps_hours: 24, min_samples: 4, min_mag: 4.5 }
      : mode === "wide"
        ? { eps_km: 200, eps_hours: 96, min_samples: 4, min_mag: 4.5 }
        : { eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 };
    try {
      const res = await runStrata(preset);
      strataData = res?.data || null;
      updateStrataUI();
    } catch {
      // keep existing
    }
  }

  // Segmented pill builders
  function makePills(items, getActive, onPick) {
    const btns = [];
    const wrap = createElement("div", { className: "story-pills" }, items.map((it) => {
      const b = createElement("button", {
        type: "button",
        className: `story-pill${getActive() === it.id ? " is-active" : ""}`,
        textContent: it.label,
        onClick: () => {
          onPick(it.id);
          btns.forEach((x) => x.el.classList.toggle("is-active", x.id === it.id));
        }
      });
      btns.push({ id: it.id, el: b });
      return b;
    }));
    return wrap;
  }

  const chapterDefs = [
    {
      id: "story-ch-0",
      eyebrow: "TELLURIC · 3B HİKÂYE",
      title: "Dünyadaki 488 gerçek deprem, tek bir soruda.",
      body: "Bu proje depremi tahmin etmez. Tek bir basit soruyu çözer: Elimizde sadece 8 sensör olsa, nereye koyarsak en çok depremi yakalarız?",
      extra: createElement("div", { className: "story-mini-metrics" }, [
        createElement("div", { className: "story-mini-card" }, [
          createElement("span", { className: "story-mini-val", textContent: formatInteger(events.length) }),
          createElement("span", { className: "story-mini-lbl", textContent: "Gerçek USGS depremi" })
        ]),
        createElement("div", { className: "story-mini-card" }, [
          createElement("span", { className: "story-mini-val", textContent: nearestDist !== null ? formatDistanceKm(nearestDist, 0) : "—" }),
          createElement("span", { className: "story-mini-lbl", textContent: "İzmir’e en yakın" })
        ])
      ]),
      cta: { label: "Aşağı kaydır veya başla ↓", onClick: () => scrollToChapter(1) }
    },
    {
      id: "story-ch-1",
      eyebrow: "ADIM 1 / 3 · GRUPLAMA",
      title: "Birbirine yakın depremleri aynı renge boya.",
      body: "Küre üzerindeki yüzlerce noktadan hangileri aynı aileden? Düğmelere bas, renkli grupların kürede anında nasıl değiştiğini izle.",
      extra: createElement("div", { className: "stack", style: "gap: 12px;" }, [
        strataStatEl,
        strataSubEl,
        makePills(
          [
            { id: "narrow", label: "Sıkı" },
            { id: "balanced", label: "Dengeli" },
            { id: "wide", label: "Geniş" }
          ],
          () => strataMode,
          (id) => { loadStrataMode(id); }
        )
      ])
    },
    {
      id: "story-ch-2",
      eyebrow: "ADIM 2 / 3 · MODEL TESTİ",
      title: "Eski depremler, yenilerini yakalıyor mu?",
      body: "Model sadece ilk günleri görüp yeşil bir ısı haritası çıkarıyor. Sonra hiç görmediği son 5 günün depremleriyle sınava giriyor.",
      extra: createElement("div", { className: "stack", style: "gap: 12px;" }, [
        orbitStatEl,
        orbitSubEl,
        makePills(
          [
            { id: "origin", label: "Tüm kayıtlar" },
            { id: "revision_filtered", label: "Düzeltilenler hariç" }
          ],
          () => orbitMode,
          (id) => { orbitMode = id; updateOrbitUI(); }
        )
      ])
    },
    {
      id: "story-ch-3",
      eyebrow: "ADIM 3 / 3 · 8 SENSÖR PLANI",
      title: "Elimizde sadece 8 sensör var. Nereye koyalım?",
      body: "Hepsini tek noktaya yığan basit yöntem neredeyse hiçbirini yakalayamaz. Akıllı kapsama ise yeşil halkaları dünyaya akıllıca dağıtır.",
      extra: createElement("div", { className: "stack", style: "gap: 12px;" }, [
        apertureStatEl,
        apertureSubEl,
        makePills(
          [
            { id: "greedy", label: "Akıllı kapsama" },
            { id: "baseline", label: "Basit yoğunluk" }
          ],
          () => apertureMode,
          (id) => { apertureMode = id; updateApertureUI(); }
        )
      ])
    },
    {
      id: "story-ch-4",
      eyebrow: "SEN DE İNCELE",
      title: "Tek tıkla tam bilimsel laboratuvara geç.",
      body: "Bu 3B hikâyedeki her sayı, 28 doğrulanmış açık kaynak (USGS & Natural Earth) üzerinden hesaplandı. İstersen şimdi 2B haritalar, grafikler ve formüllerle kendin oyna.",
      extra: createElement("div", { className: "row", style: "gap: 10px; flex-wrap: wrap;" }, [
        createElement("a", { href: "#/observatory", className: "btn btn-primary", textContent: "2B Laboratuvarı Aç →" }),
        createElement("a", { href: "https://github.com/batuhanerbenn03/telluric", target: "_blank", rel: "noopener noreferrer", className: "btn", textContent: "GitHub Kodu" })
      ])
    }
  ];

  // Sticky 3D Globe panel
  const canvas = createElement("canvas", {
    className: "story-canvas",
    role: "img",
    "aria-label": "Etkileşimli 3B dünya küresi"
  });

  const stageLabel = createElement("div", { className: "story-stage-badge", textContent: "Sürükle · Döndür · Kaydır" });
  const spinToggleBtn = createElement("button", {
    type: "button",
    className: "map-zoom-btn map-zoom-btn--text",
    textContent: "Durdur",
    onClick: () => {
      autoSpin = !autoSpin;
      spinToggleBtn.textContent = autoSpin ? "Durdur" : "Döndür";
    }
  });

  const globeControls = createElement("div", { className: "map-zoom-controls" }, [
    createElement("button", { type: "button", className: "map-zoom-btn", textContent: "+", "aria-label": "Yakınlaştır", onClick: () => { targetZoom = Math.min(2.6, targetZoom * 1.25); } }),
    createElement("button", { type: "button", className: "map-zoom-btn", textContent: "−", "aria-label": "Uzaklaştır", onClick: () => { targetZoom = Math.max(0.75, targetZoom / 1.25); } }),
    createElement("button", {
      type: "button",
      className: "map-zoom-btn map-zoom-btn--text",
      textContent: "İzmir",
      onClick: () => { autoSpin = false; spinToggleBtn.textContent = "Döndür"; targetLon = focus.lon; targetLat = focus.lat; targetZoom = 1.6; }
    }),
    spinToggleBtn
  ]);

  const globeWrap = createElement("div", { className: "story-globe-wrap" }, [
    canvas,
    stageLabel,
    globeControls
  ]);

  // Dots navigation
  const dotEls = [];
  const dotsNav = createElement("nav", { className: "story-dots", "aria-label": "Hikâye adımları" }, chapterDefs.map((ch, idx) => {
    const dot = createElement("button", {
      type: "button",
      className: `story-dot${idx === 0 ? " is-active" : ""}`,
      title: ch.title,
      "aria-label": `Adım ${idx + 1}`,
      onClick: () => scrollToChapter(idx)
    });
    dotEls.push(dot);
    return dot;
  }));

  const chapterEls = chapterDefs.map((ch, idx) => {
    const card = createElement("article", { className: "story-card" }, [
      createElement("span", { className: "eyebrow", textContent: ch.eyebrow }),
      createElement("h2", { className: "story-title", textContent: ch.title }),
      createElement("p", { className: "story-body", textContent: ch.body }),
      ch.extra || null,
      ch.cta
        ? createElement("button", { type: "button", className: "btn btn-primary", style: "margin-top: 8px; align-self: flex-start;", textContent: ch.cta.label, onClick: ch.cta.onClick })
        : null
    ]);
    return createElement("section", { id: ch.id, className: `story-step${idx === 0 ? " is-active" : ""}`, dataset: { step: String(idx) } }, [card]);
  });

  const narrativeCol = createElement("div", { className: "story-narrative" }, chapterEls);

  const root = createElement("div", { className: "story-shell" }, [
    dotsNav,
    narrativeCol,
    createElement("div", { className: "story-visual" }, [globeWrap])
  ]);

  container.replaceChildren(root);

  function setActiveChapter(idx) {
    if (idx === chapter) return;
    chapter = idx;
    chapterEls.forEach((el, i) => el.classList.toggle("is-active", i === idx));
    dotEls.forEach((d, i) => d.classList.toggle("is-active", i === idx));

    if (idx === 0) {
      autoSpin = true;
      spinToggleBtn.textContent = "Durdur";
      targetLat = 24.0;
      targetZoom = 1.0;
      stageLabel.textContent = "488 Gerçek USGS Depremi · Sürükleyip döndür";
    } else if (idx === 1) {
      autoSpin = false;
      spinToggleBtn.textContent = "Döndür";
      const top = [...(strataData?.clusters || [])].sort((a, b) => (b.count || 0) - (a.count || 0))[0];
      if (top && Number.isFinite(top.centroid_lon)) {
        targetLon = top.centroid_lon;
        targetLat = Math.max(-55, Math.min(55, top.centroid_lat));
      }
      targetZoom = 1.25;
      stageLabel.textContent = "ADIM 1 · Renkli Deprem Grupları (STRATA)";
    } else if (idx === 2) {
      autoSpin = true;
      spinToggleBtn.textContent = "Durdur";
      targetLat = 15.0;
      targetZoom = 1.05;
      stageLabel.textContent = "ADIM 2 · Yeşil Olasılık Isısı (ORBIT)";
    } else if (idx === 3) {
      autoSpin = false;
      spinToggleBtn.textContent = "Döndür";
      const sel = apertureMode === "greedy" ? apertureData?.greedy?.selected : apertureData?.baseline?.selected;
      if (sel && sel[0]) {
        targetLon = sel[0].lon;
        targetLat = Math.max(-45, Math.min(45, sel[0].lat));
      }
      targetZoom = 1.0;
      stageLabel.textContent = "ADIM 3 · 8 Sensör Halkası (APERTURE)";
    } else {
      autoSpin = true;
      spinToggleBtn.textContent = "Durdur";
      targetLon = focus.lon;
      targetLat = focus.lat;
      targetZoom = 1.15;
      stageLabel.textContent = "İzmir Merkezli · 2B Laboratuvara Hazır";
    }
  }

  function scrollToChapter(idx) {
    const el = chapterEls[idx];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    setActiveChapter(idx);
  }

  // IntersectionObserver for buttery scrollytelling
  const observer = new IntersectionObserver(
    (entries) => {
      let best = null;
      for (const entry of entries) {
        if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
          best = entry;
        }
      }
      if (best) {
        const idx = Number(best.target.dataset.step);
        if (Number.isFinite(idx)) setActiveChapter(idx);
      }
    },
    { threshold: [0.35, 0.55, 0.75] }
  );
  chapterEls.forEach((el) => observer.observe(el));

  // Mouse/touch drag to rotate 3D globe
  function onPointerDown(e) {
    dragging = true;
    autoSpin = false;
    spinToggleBtn.textContent = "Döndür";
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - lastDragX;
    const dy = e.clientY - lastDragY;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
    targetLon -= dx * 0.35;
    targetLat = Math.max(-75, Math.min(75, targetLat + dy * 0.35));
    cLon = targetLon;
    cLat = targetLat;
  }
  function onPointerUp() { dragging = false; }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  // Load real data in background (instant on GitHub Pages)
  Promise.allSettled([
    runStrata({ eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 }).then((r) => { strataData = r?.data || null; updateStrataUI(); }),
    runOrbit({ weights: "group", replay: "origin" }).then((r) => { orbitOrigin = r?.data || null; updateOrbitUI(); }),
    runOrbit({ weights: "group", replay: "revision_filtered" }).then((r) => { orbitFiltered = r?.data || null; updateOrbitUI(); }),
    runAperture({ budget: 8, radius_km: 250, target_mode: "group" }).then((r) => { apertureData = r?.data || null; updateApertureUI(); })
  ]);

  function drawFrame() {
    if (destroyed) return;
    pulsePhase += 0.04;

    if (autoSpin && !dragging) {
      targetLon += 0.14;
    }
    cLon = shortestAngleLerp(cLon, targetLon, dragging ? 1 : 0.08);
    cLat += (targetLat - cLat) * (dragging ? 1 : 0.08);
    zoom += (targetZoom - zoom) * 0.08;

    const rect = globeWrap.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 620));
    const h = Math.max(280, Math.round(rect.height || 520));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep space background with subtle atmospheric emerald halo
    ctx.fillStyle = "#060B0A";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.41 * zoom;

    const halo = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.24);
    halo.addColorStop(0, "rgba(68, 224, 152, 0.20)");
    halo.addColorStop(0.6, "rgba(28, 110, 82, 0.09)");
    halo.addColorStop(1, "rgba(6, 11, 10, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Globe sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const oceanGrad = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.08, cx, cy, R);
    oceanGrad.addColorStop(0, "#153029");
    oceanGrad.addColorStop(1, "#081210");
    ctx.fillStyle = oceanGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(130, 240, 178, 0.38)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.clip();

    // Graticule
    ctx.strokeStyle = "rgba(147, 176, 162, 0.11)";
    ctx.lineWidth = 1;
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let started = false;
      for (let lat = -85; lat <= 85; lat += 6) {
        const p = orthoProject(lon, lat, cLon, cLat, cx, cy, R);
        if (p.visible) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
        } else { started = false; }
      }
      ctx.stroke();
    }
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let started = false;
      for (let lon = -180; lon <= 180; lon += 6) {
        const p = orthoProject(lon, lat, cLon, cLat, cx, cy, R);
        if (p.visible) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else { ctx.lineTo(p.x, p.y); }
        } else { started = false; }
      }
      ctx.stroke();
    }

    drawWorldRings(ctx, worldMap, cLon, cLat, cx, cy, R);

    // Chapter 2: ORBIT probability heat spots
    if (chapter === 2) {
      const rec = orbitMode === "revision_filtered" ? orbitFiltered : orbitOrigin;
      const grid = rec?.grid;
      if (grid && Array.isArray(grid.values) && Array.isArray(grid.lats) && Array.isArray(grid.lons)) {
        const vals = grid.values;
        const lats = grid.lats;
        const lons = grid.lons;
        const step = 2;
        for (let r = 0; r < lats.length; r += step) {
          for (let c = 0; c < lons.length; c += step) {
            const v = vals[r]?.[c];
            if (v === undefined || v < 1.2) continue;
            const p = orthoProject(lons[c], lats[r], cLon, cLat, cx, cy, R);
            if (!p.visible) continue;
            const alpha = Math.min(0.65, (v - 1.0) / 5.5) * p.depth;
            if (alpha < 0.04) continue;
            ctx.fillStyle = `rgba(110, 248, 174, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 4.5 + alpha * 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Real earthquake points
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const p = orthoProject(ev.lon, ev.lat, cLon, cLat, cx, cy, R);
      if (!p.visible) continue;
      const mag = Number(ev.mag ?? 4.5);
      let radius = Math.max(1.8, (mag - 3.6) * 2.1);
      let color = `rgba(180, 247, 151, ${(0.35 + p.depth * 0.55).toFixed(2)})`;

      if (chapter === 1) {
        const cid = memberClusterMap.get(ev.id);
        if (cid) {
          const idx = Math.max(0, parseInt(cid.replace(/\D/g, ""), 10) - 1) % CLUSTER_COLORS.length;
          color = CLUSTER_COLORS[idx];
          radius += 1.6;
        } else {
          color = "rgba(130, 152, 142, 0.28)";
          radius = 1.6;
        }
      } else if (chapter === 2) {
        color = `rgba(255, 210, 110, ${(0.25 + p.depth * 0.4).toFixed(2)})`;
      } else if (chapter === 3) {
        color = `rgba(255, 218, 130, ${(0.25 + p.depth * 0.45).toFixed(2)})`;
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chapter 3: APERTURE 8 sensor rings pulsing on 3D globe!
    if (chapter === 3 && apertureData) {
      const selected = apertureMode === "greedy" ? (apertureData.greedy?.selected || []) : (apertureData.baseline?.selected || []);
      const ringColor = apertureMode === "greedy" ? "#5DF2A6" : "#FF9F5A";
      const pulse = 1 + Math.sin(pulsePhase * 1.4) * 0.14;

      for (let i = 0; i < selected.length; i++) {
        const s = selected[i];
        const p = orthoProject(s.lon, s.lat, cLon, cLat, cx, cy, R);
        if (!p.visible) continue;
        const rr = Math.max(12, R * 0.085) * pulse;
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.2;
        ctx.fillStyle = apertureMode === "greedy" ? "rgba(93, 242, 166, 0.16)" : "rgba(255, 159, 90, 0.16)";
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
    }

    // İzmir reference beacon
    const iz = orthoProject(focus.lon, focus.lat, cLon, cLat, cx, cy, R);
    if (iz.visible) {
      const pr = 6 + Math.sin(pulsePhase * 1.6) * 2.5;
      ctx.strokeStyle = "rgba(255, 224, 130, 0.85)";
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
    rafId = requestAnimationFrame(drawFrame);
  }

  rafId = requestAnimationFrame(drawFrame);

  cleanupFn = () => {
    destroyed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    observer.disconnect();
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
  };
}

export function unmount() {
  if (cleanupFn) {
    cleanupFn();
    cleanupFn = null;
  }
}
