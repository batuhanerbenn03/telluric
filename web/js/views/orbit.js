import {
  createElement,
  createSvgIcon,
  formatInteger,
  formatSigned
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { getState, setState } from "../store.js";
import { runOrbit } from "../api.js";
import { createSourceBadge } from "../components/source-badge.js";
import { createVerdictBand } from "../components/verdict.js";
import { createRadioGroup, createToggleRow } from "../components/controls.js";
import { createAccordion } from "../components/accordion.js";
import { createMap, drawCountries, drawGraticule } from "../maps/base-map.js";
import { drawDensity } from "../maps/density-layer.js";
import { drawEvents } from "../maps/event-layer.js";
import { createValidationMatrix } from "../charts/matrix.js";
import { createComparisonChart } from "../charts/comparison.js";

let mapInstance = null;
let activeAbort = null;
let showDensity = true;
let showTestEvents = false;

// Preserve both origin and revision_filtered runs per snapshot so neither erases the other
let cacheSnapshotId = null;
let originRecord = null;
let filteredRecord = null;

function syncCacheSnapshot(snapshotId) {
  if (cacheSnapshotId !== snapshotId) {
    cacheSnapshotId = snapshotId;
    originRecord = null;
    filteredRecord = null;
  }
}

function buildOrbitVerdict(result, status, experimentId, cfg) {
  const prov = {
    data_sources: ["SRC-01"],
    method_sources: ["SRC-14", "SRC-18", "SRC-19", "SRC-20"],
    experiment_id: experimentId,
    parameters: result?.selected || cfg,
    state: "derived"
  };

  if (status === "running") {
    return createVerdictBand({
      eyebrow: "SONUÇ · ORBIT",
      accentVar: "--model",
      headline: "Eski depremlerle harita hazırlanıyor ve yenileriyle test ediliyor…",
      subline: "Eski ve yeni veriler birbirine hiç karışmaz.",
      loading: true,
      provenance: prov
    });
  }

  if (!result) {
    return createVerdictBand({
      eyebrow: "SONUÇ · ORBIT",
      accentVar: "--model",
      headline: "Test henüz çalışmadı.",
      subline: "Sağdaki düğmelerden birine tıkla; modelin yeni depremleri kaç kat iyi yakaladığını hemen gör.",
      loading: true,
      provenance: prov
    });
  }

  const igStr = formatSigned(result.test_ig, 2);
  const multiplier = Math.exp(result.test_ig);
  const multStr = Number.isFinite(multiplier) ? `${multiplier.toFixed(1).replace(".", ",")}×` : "—";
  const relation = result.test_ig > 0 ? "daha iyi" : result.test_ig < 0 ? "daha zayıf" : "aynı düzeyde";
  const weightLabel = cfg.weights === "group" ? "Her grup eşit" : "Her deprem eşit";
  const replayLabel = result.replay === "revision_filtered" ? "düzeltilenler hariç" : "tüm kayıtlar";

  return createVerdictBand({
    eyebrow: "SONUÇ · ORBIT",
    accentVar: "--model",
    headline: `Süper! Model hiç görmediği son 5 günün ${formatInteger(result.test_count)} depremini rastgele tahmine göre ${multStr} ${relation} buldu!`,
    subline: "1,0× = yazı-tura gibi kör tahmin. Sayı büyüdükçe harita daha başarılı demektir. (Deprem tahmini değildir.)",
    primaryValue: multStr,
    primaryUnit: "daha iyi",
    primaryLabel: "Rastgeleye göre",
    secondaryMetric: `${weightLabel} · ${replayLabel}`,
    experimentId,
    provenance: prov
  });
}

let lastChangeNote = null;

async function executeOrbit(container, cfg) {
  if (activeAbort) activeAbort.abort();
  activeAbort = new AbortController();
  const requestedSnapshot = getState().snapshotId;
  const prev = getState().orbit.result;
  syncCacheSnapshot(requestedSnapshot);

  setState((s) => ({
    orbit: { ...s.orbit, config: cfg, status: "running", error: null }
  }));

  try {
    const res = await runOrbit({ snapshot_id: requestedSnapshot, ...cfg }, activeAbort.signal);
    if (getState().snapshotId !== requestedSnapshot && requestedSnapshot !== null) return;
    const data = res?.data || null;
    const expId = res?.meta?.experiment_id || null;

    if (prev && data) {
      const prevMult = `${Math.exp(prev.test_ig).toFixed(1).replace(".", ",")}×`;
      const nextMult = `${Math.exp(data.test_ig).toFixed(1).replace(".", ",")}×`;
      const modeText = data.replay === "revision_filtered" ? "Düzeltilenler hariç" : "Tüm kayıtlar";
      lastChangeNote = `Değişti (${modeText}): başarı ${prevMult} → ${nextMult}`;
    }

    if (data) {
      if (data.replay === "revision_filtered") {
        filteredRecord = { result: data, experimentId: expId, weights: cfg.weights };
      } else {
        originRecord = { result: data, experimentId: expId, weights: cfg.weights };
      }
    }

    activeAbort = null;
    setState((s) => ({
      orbit: {
        ...s.orbit,
        config: cfg,
        result: data,
        experimentId: expId,
        meta: res?.meta || null,
        status: "ready",
        error: null
      }
    }));
    await mount(container, getState());
  } catch (err) {
    activeAbort = null;
    if (err && err.name === "AbortError") {
      setState((s) => ({
        orbit: { ...s.orbit, status: s.orbit.result ? "ready" : "idle" }
      }));
      return;
    }
    setState((s) => ({
      orbit: { ...s.orbit, status: "error", error: err.message }
    }));
    await mount(container, getState());
  }
}

export async function mount(container, state) {
  unmount();
  syncCacheSnapshot(state.snapshotId);

  const orbit = state.orbit;
  const cfg = orbit.config;
  const result = orbit.result;

  if (result) {
    if (result.replay === "revision_filtered" && !filteredRecord) {
      filteredRecord = { result, experimentId: orbit.experimentId, weights: cfg.weights };
    } else if (result.replay === "origin" && !originRecord) {
      originRecord = { result, experimentId: orbit.experimentId, weights: cfg.weights };
    }
  }

  const events = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const shouldAutoRun = events.length > 0 && !result && orbit.status === "idle";

  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.orbit.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.orbit.title }),
      createElement("p", { className: "view-lead", textContent: TR.orbit.lead })
    ])
  ]);

  const verdict = buildOrbitVerdict(
    result,
    shouldAutoRun ? "running" : orbit.status,
    orbit.experimentId,
    cfg
  );

  const splitBar = createElement("section", { className: "panel stack", style: "gap: 10px;" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "NASIL TEST EDİLDİ? (ESKİ → AYAR → YENİ)" }),
      createSourceBadge({ title: "Kronolojik ayrım", data_sources: ["SRC-01"], method_sources: ["SRC-19"], state: "derived" })
    ]),
    createElement("div", { className: "window-bar" }, [
      createElement("div", { className: "window-seg window-seg--train" }, [
        createElement("span", { textContent: "ESKİ (18 gün öğrenme)" }),
        createElement("span", { textContent: result ? formatInteger(result.train_count) : "—" })
      ]),
      createElement("div", { className: "window-seg window-seg--val" }, [
        createElement("span", { textContent: "AYAR (5 gün deneme)" }),
        createElement("span", { textContent: result ? formatInteger(result.validation_count) : "—" })
      ]),
      createElement("div", { className: "window-seg window-seg--test" }, [
        createElement("span", { textContent: "YENİ (5 gün sınav)" }),
        createElement("span", { textContent: result ? formatInteger(result.test_count) : "—" })
      ])
    ])
  ]);

  const mapHost = createElement("div");
  const mapCard = createElement("section", { className: "map-card" }, [
    createElement("div", { className: "map-toolbar" }, [
      createElement("span", { className: "panel-label", textContent: TR.orbit.mapLabel }),
      createSourceBadge({
        title: TR.orbit.mapLabel,
        data_sources: ["SRC-01", "SRC-04"],
        method_sources: ["SRC-14", "SRC-15", "SRC-16", "SRC-17", "SRC-18"],
        experiment_id: orbit.experimentId,
        parameters: result?.selected || cfg,
        state: "derived"
      })
    ]),
    mapHost,
    createElement("div", { className: "map-legend" }, [
      createElement("div", { className: "density-legend" }, [
        createElement("div", { className: "density-bar", "aria-hidden": "true" }),
        createElement("div", { className: "density-ticks" }, [
          createElement("span", { textContent: "−4" }),
          createElement("span", { textContent: "−2" }),
          createElement("span", { textContent: "0" }),
          createElement("span", { textContent: "+2" }),
          createElement("span", { textContent: "+4" }),
          createElement("span", { textContent: "+6" })
        ]),
        createElement("span", { className: "muted", style: "font-size:0.7rem;", textContent: TR.orbit.densityLegendLabel })
      ]),
      showTestEvents
        ? createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--heldout" }), "Test kayıtları"])
        : null
    ])
  ]);

  const flowStrip = createElement("div", { className: "module-flow", "aria-label": "Nasıl çalışır?" }, [
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "1" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Geçmişten öğren" }),
        createElement("span", { className: "module-flow-desc", textContent: "İlk 18 günden ısı haritası çıkarılır." })
      ])
    ]),
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "2" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Ayarları seç" }),
        createElement("span", { className: "module-flow-desc", textContent: "Orta 5 günde en iyi denge bulunur." })
      ])
    ]),
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "3" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Son 5 günde sınav" }),
        createElement("span", { className: "module-flow-desc", textContent: "Hiç görmediği depremlerle puanlanır." })
      ])
    ])
  ]);

  const controls = createElement("aside", { className: "control-panel" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "MODEL AYARLARI" }),
      createSourceBadge({ title: "vMF model ayarları", data_sources: [], method_sources: ["SRC-14", "SRC-17"], state: "experimental" })
    ]),
    createRadioGroup({
      name: "orbit-weights",
      label: "Eğitim dengesi",
      hint: "Seçim değiştiğinde model anında yeniden çalışır.",
      value: cfg.weights,
      options: [
        { value: "group", label: "Her kümeyi 1 kez say (Önerilen)" },
        { value: "event", label: "Her depremi ayrı say" }
      ],
      onChange: (v) => {
        const nextCfg = { ...getState().orbit.config, weights: v };
        executeOrbit(container, nextCfg);
      }
    }),
    createRadioGroup({
      name: "orbit-replay",
      label: "Gerçekçilik testi",
      hint: "Seçim değiştiğinde model anında yeniden çalışır.",
      value: cfg.replay,
      options: [
        { value: "origin", label: "Tüm kayıtlar (olay zamanına göre)" },
        { value: "revision_filtered", label: "Sonradan düzeltilenleri çıkar" }
      ],
      onChange: (v) => {
        const nextCfg = { ...getState().orbit.config, replay: v };
        executeOrbit(container, nextCfg);
      }
    }),
    createToggleRow({
      label: "Yoğunluk ısısını göster",
      hint: "Yeşil sıcaklık katmanını haritada aç/kapat.",
      pressed: showDensity,
      onChange: (v) => { showDensity = v; mapInstance?.redraw(); }
    }),
    createToggleRow({
      label: "Test depremlerini göster (sarı)",
      hint: "Modelin hiç görmediği son 5 günün gerçek depremleri.",
      pressed: showTestEvents,
      onChange: (v) => { showTestEvents = v; mount(container, getState()); }
    }),
    result?.selected
      ? createElement("div", { className: "mini-list" }, [
          createElement("div", { className: "mini-item" }, [
            createElement("span", { className: "mini-item-label", textContent: "Otomatik seçilen en iyi ayar" }),
            createElement("span", { className: "mini-item-value", textContent: `κ = ${result.selected.kappa} · α = ${result.selected.alpha.toFixed(2)}` })
          ])
        ])
      : null,
    createElement("button", {
      type: "button",
      className: "btn btn-primary",
      disabled: orbit.status === "running",
      textContent: orbit.status === "running" ? TR.common.calculating : "Modeli yeniden sına",
      onClick: () => executeOrbit(container, getState().orbit.config)
    })
  ]);

  let statusNotice = null;
  if (orbit.status === "error") {
    statusNotice = createElement("div", { className: "notice notice--error" }, [
      createSvgIcon("warning", "icon"),
      createElement("span", { textContent: orbit.error || "ORBIT modeli çalıştırılamadı." })
    ]);
  }

  const matrix = createValidationMatrix({
    title: TR.orbit.matrixTitle,
    candidates: result?.candidates || [],
    selected: result?.selected || null,
    provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-14", "SRC-18", "SRC-19"], state: "derived" }
  });

  const comparisonRows = [];
  if (originRecord?.result) {
    const om = Math.exp(originRecord.result.test_ig).toFixed(1).replace(".", ",");
    comparisonRows.push({
      label: `Normal test (${originRecord.weights === "group" ? "Her grup eşit" : "Her deprem eşit"})`,
      value: originRecord.result.test_ig,
      displayValue: `${om}× daha iyi`,
      color: "#76DBD4"
    });
  }
  if (filteredRecord?.result) {
    const fm = Math.exp(filteredRecord.result.test_ig).toFixed(1).replace(".", ",");
    comparisonRows.push({
      label: `Temiz test (${filteredRecord.weights === "group" ? "Her grup eşit" : "Her deprem eşit"})`,
      value: filteredRecord.result.test_ig,
      displayValue: `${fm}× daha iyi`,
      color: "#FFB76C"
    });
  }
  if (comparisonRows.length) {
    comparisonRows.push({
      label: "Rastgele tahmin (yazı-tura)",
      value: 0,
      displayValue: "1,0×",
      color: "#82978D"
    });
  }

  const comparison = createComparisonChart({
    title: TR.orbit.resultsTitle,
    rows: comparisonRows,
    note: `${TR.orbit.explanation} ${TR.orbit.explanationCaveat}`,
    provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-14", "SRC-18", "SRC-19", "SRC-20"], state: "derived" }
  });

  // Side-by-side origin vs revision_filtered delta comparison
  const origVal = originRecord?.result?.test_ig ?? null;
  const filtVal = filteredRecord?.result?.test_ig ?? null;
  const deltaVal = origVal !== null && filtVal !== null ? filtVal - origVal : null;

  const missingReplay = !originRecord
    ? "origin"
    : !filteredRecord
      ? "revision_filtered"
      : null;

  const revisionActionLabel = missingReplay === "origin"
    ? "Güncellemeler dahil çalıştır (origin)"
    : missingReplay === "revision_filtered"
      ? "Duyarlılık analizini çalıştır (güncellenenler hariç)"
      : "Duyarlılık analizini yeniden çalıştır";

  const origMult = origVal !== null ? `${Math.exp(origVal).toFixed(1).replace(".", ",")}×` : "—";
  const filtMult = filtVal !== null ? `${Math.exp(filtVal).toFixed(1).replace(".", ",")}×` : "—";
  const multDiff = origVal !== null && filtVal !== null
    ? `${(Math.exp(filtVal) - Math.exp(origVal) >= 0 ? "+" : "−")}${Math.abs(Math.exp(filtVal) - Math.exp(origVal)).toFixed(1).replace(".", ",")}×`
    : "—";

  const revisionPanel = createElement("section", { className: "panel stack" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: TR.orbit.revisionTitle }),
      createSourceBadge({ title: TR.orbit.revisionTitle, data_sources: ["SRC-01"], method_sources: ["SRC-09", "SRC-19"], state: "derived" })
    ]),
    createElement("p", { className: "section-subtitle", textContent: TR.orbit.revisionBody }),
    createElement("div", { className: "delta-compare" }, [
      createElement("div", { className: "delta-cell" }, [
        createElement("span", { className: "delta-label", textContent: "Normal test (tüm kayıtlar)" }),
        createElement("span", {
          className: "delta-value",
          textContent: origMult
        }),
        createElement("span", {
          className: "delta-meta",
          textContent: originRecord?.result
            ? `${formatInteger(originRecord.result.final_train_count)} eski depremle`
            : "Henüz çalışmadı"
        })
      ]),
      createElement("div", { className: "delta-cell" }, [
        createElement("span", { className: "delta-label", textContent: "Temiz test (düzeltilenler hariç)" }),
        createElement("span", {
          className: "delta-value",
          textContent: filtMult
        }),
        createElement("span", {
          className: "delta-meta",
          textContent: filteredRecord?.result
            ? `${formatInteger(filteredRecord.result.final_train_count)} eski depremle`
            : "Henüz çalışmadı"
        })
      ]),
      createElement("div", { className: "delta-cell" }, [
        createElement("span", { className: "delta-label", textContent: "Fark" }),
        createElement("span", {
          className: `delta-value${deltaVal !== null ? " delta-value--accent" : ""}`,
          textContent: multDiff
        }),
        createElement("span", {
          className: "delta-meta",
          textContent: result
            ? `${formatInteger(result.revised_final_train_count)} kayıt sonradan güncellenmiş`
            : "Karşılaştırma bekleniyor"
        })
      ])
    ]),
    createElement("div", { className: "row" }, [
      createElement("button", {
        type: "button",
        className: "btn btn-sm",
        disabled: orbit.status === "running",
        textContent: missingReplay === "revision_filtered" ? "Temiz testi çalıştır →" : "Karşılaştırmayı yenile",
        onClick: () => executeOrbit(container, {
          ...getState().orbit.config,
          replay: missingReplay || "revision_filtered"
        })
      })
    ])
  ]);

  const matrixAccordion = createAccordion({
    title: "Teknik detay: 22 farklı ayar denemesi",
    subtitle: "İsteğe bağlı — meraklısı için",
    meta: result?.selected ? `En iyi ayar seçildi` : null,
    content: matrix,
    open: false
  });

  const changeBanner = lastChangeNote
    ? createElement("div", { className: "notice notice--info", role: "status", "aria-live": "polite" }, [
        createElement("span", { textContent: lastChangeNote })
      ])
    : null;

  container.replaceChildren(
    header,
    flowStrip,
    verdict,
    ...(changeBanner ? [changeBanner] : []),
    ...(statusNotice ? [statusNotice] : []),
    splitBar,
    createElement("div", { className: "workspace-grid" }, [mapCard, controls]),
    comparison,
    revisionPanel,
    matrixAccordion
  );

  const contribIds = new Set((result?.contributions || []).map((c) => c.event_id));
  const testEvents = events.filter((e) => contribIds.has(e.id));

  mapInstance = createMap(mapHost, {
    ariaLabel: "ORBIT küresel göreli mekânsal yoğunluk haritası",
    onRender: (ctx, viewport) => {
      const hasCountries = drawCountries(ctx, state.worldMap, viewport);
      if (showDensity && result?.grid) {
        drawDensity(ctx, result.grid, viewport, 0.72);
      }
      drawGraticule(ctx, viewport);
      if (showTestEvents && testEvents.length) {
        drawEvents(ctx, testEvents, { viewport, mode: "heldout" });
      }
      const chips = [];
      if (!hasCountries) chips.push(TR.common.missingBasemap);
      if (!result && (orbit.status === "running" || shouldAutoRun)) chips.push(TR.common.calculating);
      mapInstance.setStatusChips(chips);
    }
  });

  if (shouldAutoRun) {
    queueMicrotask(() => executeOrbit(container, cfg));
  }
}

export function unmount() {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
    if (getState().orbit.status === "running") {
      setState((s) => ({
        orbit: { ...s.orbit, status: s.orbit.result ? "ready" : "idle" }
      }));
    }
  }
  if (mapInstance) {
    mapInstance.destroy();
    mapInstance = null;
  }
}
