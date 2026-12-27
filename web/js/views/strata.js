import {
  createElement,
  createSvgIcon,
  formatInteger,
  formatMagnitude,
  formatNumber
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { getState, setState } from "../store.js";
import { runStrata } from "../api.js";
import { createSourceBadge } from "../components/source-badge.js";
import { createLedgerStrip, createVerdictBand } from "../components/verdict.js";
import { createRangeControl, createSegmentedControl, createToggleRow } from "../components/controls.js";
import { createSortableTable } from "../components/table.js";
import { createAccordion } from "../components/accordion.js";
import { createMap, drawCountries, drawGraticule } from "../maps/base-map.js";
import { clusterColor, drawEvents, drawIzmirMarker } from "../maps/event-layer.js";
import { attachMapInteraction } from "../maps/interaction.js";
import { createBarChart } from "../charts/bars.js";

let mapInstance = null;
let detachInteraction = null;
let renderedPoints = [];
let activeAbort = null;
let debounceTimer = null;
let showNoise = true;
let showReps = true;
let displayMode = "clusters";
let selectedScenario = "balanced";

function buildMemberMap(result) {
  const map = {};
  if (Array.isArray(result?.members)) {
    for (const m of result.members) {
      map[m.event_id] = m;
    }
  }
  return map;
}

function buildRepSet(result) {
  const set = new Set();
  if (Array.isArray(result?.clusters)) {
    for (const c of result.clusters) {
      if (c.representative_event_id) set.add(c.representative_event_id);
    }
  }
  return set;
}

function buildStrataVerdict(result, status, experimentId, cfg) {
  const prov = {
    data_sources: ["SRC-01"],
    method_sources: ["SRC-11", "SRC-12", "SRC-13"],
    experiment_id: experimentId,
    parameters: cfg,
    state: "derived"
  };

  if (status === "running") {
    return createVerdictBand({
      eyebrow: "SOMUT ÇIKTI · STRATA",
      accentVar: "--observed",
      headline: "Mekânsal-zamansal kümeler hesaplanıyor…",
      subline: `Seçili komşuluk: ${cfg.eps_km} km, ${cfg.eps_hours} saat, en az ${cfg.min_samples} kayıt.`,
      loading: true,
      provenance: prov
    });
  }

  if (!result) {
    return createVerdictBand({
      eyebrow: "SOMUT ÇIKTI · STRATA",
      accentVar: "--observed",
      headline: "Kümeleme sonucu hazır değil.",
      subline: "Parametreleri seçip “Analiz et” düğmesine basarak gerçek katalog üzerinde kümeleri hesaplayabilirsiniz.",
      loading: true,
      provenance: prov
    });
  }

  const clusters = Array.isArray(result.clusters) ? result.clusters : [];
  const top = [...clusters].sort((a, b) => (b.count || 0) - (a.count || 0))[0] || null;
  const total = result.event_count ?? 0;

  let headline;
  if (top) {
    headline = `${formatInteger(total)} deprem incelendi: ${formatInteger(result.cluster_count)} ana küme bulundu. En büyük küme ${top.cluster_id} (${formatInteger(top.count)} kayıt, en büyük ${formatMagnitude(top.max_mag)}, ${formatNumber(top.duration_hours, 1)} saat).`;
  } else {
    headline = `${formatInteger(total)} deprem incelendi: seçili eşiklerde (${cfg.eps_km} km / ${cfg.eps_hours} saat / ≥${cfg.min_samples} kayıt) yoğun küme oluşmadı.`;
  }

  return createVerdictBand({
    eyebrow: "SOMUT ÇIKTI · STRATA",
    accentVar: "--observed",
    headline,
    subline: "Yoğun kümeler ayrı ayrı gruplanarak bir sonraki aşamada modelin tek bir bölgeye aşırı ağırlık vermesi önlenir.",
    primaryValue: formatInteger(result.cluster_count),
    primaryUnit: "küme",
    primaryLabel: "Bulunan küme",
    secondaryMetric: `${formatInteger(result.group_count)} toplam grup`,
    experimentId,
    provenance: prov
  });
}

let lastChangeNote = null;

async function executeStrata(container, cfg) {
  if (activeAbort) activeAbort.abort();
  activeAbort = new AbortController();
  const requestedSnapshot = getState().snapshotId;
  const prev = getState().strata.result;

  setState((s) => ({
    strata: { ...s.strata, config: cfg, status: "running", error: null }
  }));

  try {
    const res = await runStrata(
      { snapshot_id: requestedSnapshot, ...cfg },
      activeAbort.signal
    );
    if (getState().snapshotId !== requestedSnapshot && requestedSnapshot !== null) {
      return;
    }
    const nextData = res?.data || null;
    if (prev && nextData) {
      lastChangeNote = `Güncellendi (${cfg.eps_km} km / ${cfg.eps_hours} sa): ${formatInteger(prev.cluster_count)} küme → ${formatInteger(nextData.cluster_count)} küme · Tekil: ${formatInteger(prev.noise_count)} → ${formatInteger(nextData.noise_count)}`;
    } else if (nextData) {
      lastChangeNote = null;
    }
    setState((s) => ({
      strata: {
        ...s.strata,
        config: cfg,
        result: nextData,
        experimentId: res?.meta?.experiment_id || null,
        meta: res?.meta || null,
        status: "ready",
        error: null
      }
    }));
    await mount(container, getState());
  } catch (err) {
    if (err && err.name === "AbortError") return;
    setState((s) => ({
      strata: { ...s.strata, status: "error", error: err.message }
    }));
    await mount(container, getState());
  }
}

function scheduleRun(container, cfg) {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => executeStrata(container, cfg), 300);
}

export async function mount(container, state) {
  unmount();

  const strata = state.strata;
  const cfg = strata.config;
  const result = strata.result;
  const events = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const filteredEvents = events.filter((e) => (e.mag ?? 0) >= cfg.min_mag);
  const memberMap = displayMode === "clusters" ? buildMemberMap(result) : null;
  const repSet = buildRepSet(result);

  const shouldAutoRun = events.length > 0 && !result && strata.status === "idle";

  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.strata.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.strata.title }),
      createElement("p", { className: "view-lead", textContent: TR.strata.lead })
    ])
  ]);

  const flowStrip = createElement("div", { className: "module-flow", "aria-label": "Nasıl çalışır?" }, [
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "1" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Hazır ayar seç" }),
        createElement("span", { className: "module-flow-desc", textContent: "Sıkı, dengeli veya geniş taramaya tıkla." })
      ])
    ]),
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "2" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Aynı renk = aynı küme" }),
        createElement("span", { className: "module-flow-desc", textContent: "Yakın tarih ve konumdakiler gruplanır." })
      ])
    ]),
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "3" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Tekil olaylar ayrılır" }),
        createElement("span", { className: "module-flow-desc", textContent: "× işaretliler tek başına olan depremlerdir." })
      ])
    ])
  ]);

  const verdict = buildStrataVerdict(
    result,
    shouldAutoRun ? "running" : strata.status,
    strata.experimentId,
    cfg
  );

  const ledger = createLedgerStrip([
    {
      label: "Bulunan küme",
      value: result ? formatInteger(result.cluster_count) : null,
      note: result ? `Toplam ${formatInteger(result.group_count)} ayrı grup` : "Hesaplanıyor",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-12", "SRC-13"], state: "derived" }
    },
    {
      label: "Ana küme üyeleri",
      value: result ? formatInteger(result.core_count) : null,
      note: "Çevresi yoğun çekirdek depremler",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-12"], state: "derived" }
    },
    {
      label: "Kenar üyeleri",
      value: result ? formatInteger(result.border_count) : null,
      note: "Kümeye komşu sınır kayıtları",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-12"], state: "derived" }
    },
    {
      label: "Tekil depremler",
      value: result ? formatInteger(result.noise_count) : null,
      note: "Kümeye girmeyen bağımsız olaylar",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-12", "SRC-13"], state: "derived" }
    }
  ]);

  const warning = createElement("div", { className: "notice" }, [
    createElement("div", { className: "notice-content" }, [
      createElement("span", { className: "muted", textContent: TR.strata.warning })
    ]),
    createSourceBadge({ title: "Kümeleme yorum sınırı", data_sources: [], method_sources: ["SRC-13", "SRC-23"], state: "experimental" })
  ]);

  const mapHost = createElement("div");
  const mapCard = createElement("section", { className: "map-card" }, [
    createElement("div", { className: "map-toolbar" }, [
      createElement("span", { className: "panel-label", textContent: "KÜMELEME HARİTASI" }),
      createSourceBadge({
        title: "STRATA küme üyeliği",
        data_sources: ["SRC-01", "SRC-04"],
        method_sources: ["SRC-11", "SRC-12", "SRC-13"],
        experiment_id: strata.experimentId,
        parameters: cfg,
        state: "derived"
      })
    ]),
    mapHost,
    createElement("div", { className: "map-legend" }, [
      createElement("div", { className: "legend-items" }, [
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--observed" }), "Çekirdek"]),
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--ring" }), "Sınır"]),
        createElement("span", { className: "legend-item" }, ["× Küme dışı"]),
        createElement("span", { className: "legend-item" }, ["◎ Temsilci"])
      ])
    ])
  ]);

  const advancedSettings = createAccordion({
    title: "Ayrıntılı ayarlar (mesafe, zaman, eşik)",
    subtitle: `${cfg.eps_km} km · ${cfg.eps_hours} sa · ≥${cfg.min_samples} kayıt · M≥${cfg.min_mag.toFixed(1)}`,
    open: false,
    content: createElement("div", { className: "stack" }, [
      createRangeControl({
        id: "strata-eps-km",
        label: "Uzaklık sınırı (km)",
        hint: "İki deprem en fazla bu kadar yakınsa aynı gruba girer.",
        min: 10, max: 500, step: 10, value: cfg.eps_km, unit: "km",
        onChange: (v) => { selectedScenario = "custom"; scheduleRun(container, { ...cfg, eps_km: v }); }
      }),
      createRangeControl({
        id: "strata-eps-hours",
        label: "Zaman penceresi (saat)",
        hint: "İki deprem arasında en fazla kaç saat olabilir?",
        min: 1, max: 168, step: 1, value: cfg.eps_hours, unit: "saat",
        onChange: (v) => { selectedScenario = "custom"; scheduleRun(container, { ...cfg, eps_hours: v }); }
      }),
      createRangeControl({
        id: "strata-min-samples",
        label: "En az kaç deprem?",
        hint: "Bir grubun 'küme' sayılması için gereken minimum kayıt.",
        min: 2, max: 20, step: 1, value: cfg.min_samples,
        onChange: (v) => { selectedScenario = "custom"; scheduleRun(container, { ...cfg, min_samples: v }); }
      }),
      createRangeControl({
        id: "strata-min-mag",
        label: "En düşük büyüklük",
        hint: "Bu büyüklüğün altındaki depremler analiz dışı kalır.",
        min: 4.5, max: 7.5, step: 0.1, value: cfg.min_mag,
        onChange: (v) => { selectedScenario = "custom"; scheduleRun(container, { ...cfg, min_mag: v }); }
      }),
      createToggleRow({
        label: "Tekil depremleri göster (×)",
        hint: "Hiçbir kümeye girmeyen bağımsız kayıtları aç/kapat.",
        pressed: showNoise,
        onChange: (v) => { showNoise = v; mapInstance?.redraw(); }
      }),
      createToggleRow({
        label: "Küme merkezlerini vurgula (◎)",
        hint: "Her kümenin temsilci depremini halkayla işaretler.",
        pressed: showReps,
        onChange: (v) => { showReps = v; mapInstance?.redraw(); }
      }),
      createSegmentedControl({
        label: "Harita görünümü",
        hint: "Renkli kümeleri veya sade ham deprem noktalarını gör.",
        value: displayMode,
        options: [
          { value: "clusters", label: "Renkli kümeler" },
          { value: "events", label: "Ham depremler" }
        ],
        onChange: (v) => { displayMode = v; mount(container, getState()); }
      })
    ])
  });

  const SCENARIO_HINTS = {
    narrow: "50 km / 24 sa · Yakın artçılar",
    balanced: "100 km / 48 sa · Önerilen denge",
    wide: "200 km / 96 sa · Geniş fay kuşağı",
    custom: "Kendi sınırlarını belirle"
  };

  const controls = createElement("aside", { className: "control-panel" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "TARAMA GENİŞLİĞİ" }),
      createSourceBadge({ title: "Deney parametreleri", data_sources: [], method_sources: ["SRC-12", "SRC-13"], state: "experimental" })
    ]),
    createElement("p", { className: "ctrl-hint", style: "margin-top:-6px;", textContent: "Bir düğmeye bastığında harita anında yeniden gruplanır." }),
    createElement("div", { className: "scenario-pills" },
      TR.strata.scenarios.map((sc) =>
        createElement("button", {
          type: "button",
          className: "scenario-btn",
          "aria-pressed": String(selectedScenario === sc.id),
          onClick: () => {
            selectedScenario = sc.id;
            if (sc.eps_km !== null) {
              const next = { ...cfg, eps_km: sc.eps_km, eps_hours: sc.eps_hours, min_samples: sc.min_samples };
              executeStrata(container, next);
            } else {
              mount(container, getState());
            }
          }
        }, [
          createElement("span", { className: "scenario-btn-title", textContent: sc.label }),
          createElement("span", { className: "scenario-btn-sub", textContent: SCENARIO_HINTS[sc.id] || "" })
        ])
      )
    ),
    createElement("button", {
      type: "button",
      className: "btn btn-primary",
      disabled: strata.status === "running",
      textContent: strata.status === "running" ? TR.common.calculating : "Yeniden grupla",
      onClick: () => executeStrata(container, cfg)
    }),
    advancedSettings
  ]);

  let statusNotice = null;
  if (strata.status === "error") {
    statusNotice = createElement("div", { className: "notice notice--error" }, [
      createSvgIcon("warning", "icon"),
      createElement("span", { textContent: strata.error || "STRATA analizi çalıştırılamadı." })
    ]);
  }

  const clusters = Array.isArray(result?.clusters) ? result.clusters : [];
  const sizeChart = createBarChart({
    title: TR.strata.sizeChartTitle,
    items: clusters.map((c) => ({
      label: c.cluster_id,
      value: c.count,
      color: clusterColor(c.cluster_id)
    })),
    valueLabel: "Kayıt sayısı",
    provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-12", "SRC-13"], state: "derived" }
  });

  const tableAccordion = createAccordion({
    title: "Küme ayrıntıları",
    subtitle: "Bulunan kümelerin büyüklük, süre ve temsilci özeti",
    meta: result ? `${formatInteger(result.cluster_count)} küme` : null,
    open: true,
    content: createElement("div", { className: "stack" }, [
      createElement("div", { className: "row-between" }, [
        createElement("span", { className: "muted", style: "font-size:0.75rem;", textContent: "Kaynak doğrulama" }),
        createSourceBadge({ title: TR.strata.tableTitle, data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-12", "SRC-13"], state: "derived" })
      ]),
      createSortableTable({
        caption: "Bulunan kümelerin özeti",
        initialSort: { key: "count", dir: "desc" },
        columns: [
          { key: "cluster_id", label: "Küme", sortable: true },
          { key: "count", label: "Kayıt", sortable: true, numeric: true, render: (r) => formatInteger(r.count) },
          { key: "core_count", label: "Çekirdek", sortable: true, numeric: true, render: (r) => formatInteger(r.core_count) },
          { key: "duration_hours", label: "Süre (sa)", sortable: true, numeric: true, render: (r) => formatNumber(r.duration_hours, 1) },
          { key: "max_mag", label: "En büyük M", sortable: true, numeric: true, render: (r) => formatMagnitude(r.max_mag) },
          { key: "representative_event_id", label: "Temsilci", sortable: true },
          {
            key: "src",
            label: "Kaynak",
            render: (r) => createSourceBadge({
              title: `${r.cluster_id} üyeleri`,
              data_sources: ["SRC-01"],
              method_sources: ["SRC-11", "SRC-12", "SRC-13"],
              event_ids: r.event_ids
            })
          }
        ],
        rows: clusters
      })
    ])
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
    ledger,
    createElement("div", { className: "workspace-grid" }, [mapCard, controls]),
    sizeChart,
    tableAccordion,
    warning
  );

  mapInstance = createMap(mapHost, {
    ariaLabel: "STRATA mekânsal-zamansal kümeleme haritası",
    onRender: (ctx, viewport) => {
      const hasCountries = drawCountries(ctx, state.worldMap, viewport);
      drawGraticule(ctx, viewport);
      renderedPoints = drawEvents(ctx, filteredEvents, {
        viewport,
        memberMap,
        representativeIds: repSet,
        showNoise,
        showReps
      });
      drawIzmirMarker(ctx, state.focusCity, viewport);
      const chips = [];
      if (!hasCountries) chips.push(TR.common.missingBasemap);
      if (strata.status === "running" || shouldAutoRun) chips.push(TR.common.calculating);
      mapInstance.setStatusChips(chips);
    }
  });

  detachInteraction = attachMapInteraction(mapInstance.canvas, {
    getRenderedPoints: () => renderedPoints
  });

  if (shouldAutoRun) {
    queueMicrotask(() => executeStrata(container, cfg));
  }
}

export function unmount() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
    if (getState().strata.status === "running") {
      setState((s) => ({
        strata: { ...s.strata, status: s.strata.result ? "ready" : "idle" }
      }));
    }
  }
  if (detachInteraction) {
    detachInteraction();
    detachInteraction = null;
  }
  if (mapInstance) {
    mapInstance.destroy();
    mapInstance = null;
  }
  renderedPoints = [];
}
