import {
  createElement,
  createSvgIcon,
  formatCoord,
  formatInteger,
  formatPercent
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { getState, setState } from "../store.js";
import { runAperture } from "../api.js";
import { createSourceBadge } from "../components/source-badge.js";
import { createLedgerStrip, createVerdictBand } from "../components/verdict.js";
import { createRangeControl, createSegmentedControl, createToggleRow } from "../components/controls.js";
import { createSortableTable } from "../components/table.js";
import { createAccordion } from "../components/accordion.js";
import { createMap, drawCountries, drawGraticule } from "../maps/base-map.js";
import { drawCoverage } from "../maps/coverage-layer.js";
import { drawEvents } from "../maps/event-layer.js";
import { createBarChart } from "../charts/bars.js";
import { createComparisonChart } from "../charts/comparison.js";

let mapInstance = null;
let activeAbort = null;
let strategyView = "coverage";
let showWindows = true;
let showTrain = true;
let showTest = false;

function buildApertureVerdict(result, status, experimentId, cfg) {
  const prov = {
    data_sources: ["SRC-01"],
    method_sources: ["SRC-11", "SRC-21"],
    experiment_id: experimentId,
    parameters: cfg,
    state: "derived"
  };

  if (status === "running") {
    return createVerdictBand({
      eyebrow: "SOMUT ÇIKTI · APERTURE",
      accentVar: "--scenario",
      headline: `${formatInteger(cfg.budget)} gözlem penceresi için en yüksek kapsama aranıyor…`,
      subline: `Pencere yarıçapı: ${cfg.radius_km} km. Eğitim hedefi üzerinde açgözlü maksimum kapsama uygulanır.`,
      loading: true,
      provenance: prov
    });
  }

  if (!result) {
    return createVerdictBand({
      eyebrow: "SOMUT ÇIKTI · APERTURE",
      accentVar: "--scenario",
      headline: "Gözlem planı henüz hesaplanmadı.",
      subline: "Sınırlı bütçeyle en geniş kapsamayı bulmak için “Optimize et” düğmesine basın.",
      loading: true,
      provenance: prov
    });
  }

  const g = result.greedy;
  const b = result.baseline;
  const used = g.selected?.length ?? result.budget;

  const headline = `${formatInteger(used)} pencereyle testteki yeni depremlerin ${formatPercent(g.test_fraction, 1)}’i (${formatInteger(g.test_covered)}/${formatInteger(g.test_total)}) yakalandı. Sadece yoğunluğa bakan yöntem ${formatPercent(b.test_fraction, 1)} (${formatInteger(b.test_covered)}/${formatInteger(b.test_total)}) yakaladı.`;

  return createVerdictBand({
    eyebrow: "SOMUT ÇIKTI · APERTURE",
    accentVar: "--scenario",
    headline,
    subline: `Eğitim kümesinde açgözlü yöntem ${formatPercent(g.training_fraction, 1)} (${formatInteger(g.training_covered)}/${formatInteger(g.training_total)}), yoğunluk kıyaslaması ${formatPercent(b.training_fraction, 1)} (${formatInteger(b.training_covered)}/${formatInteger(b.training_total)}) kapsadı. Pencereler varsayımsal planlama alanlarıdır.`,
    primaryValue: formatPercent(g.test_fraction, 1),
    primaryLabel: "Test kapsamı",
    secondaryMetric: `${formatInteger(g.test_covered)} / ${formatInteger(g.test_total)} yeni kayıt`,
    experimentId,
    provenance: prov
  });
}

let lastChangeNote = null;

async function executeAperture(container, cfg) {
  if (activeAbort) activeAbort.abort();
  activeAbort = new AbortController();
  const requestedSnapshot = getState().snapshotId;
  const prev = getState().aperture.result;

  setState((s) => ({
    aperture: { ...s.aperture, config: cfg, status: "running", error: null }
  }));

  try {
    const res = await runAperture({ snapshot_id: requestedSnapshot, ...cfg }, activeAbort.signal);
    if (getState().snapshotId !== requestedSnapshot && requestedSnapshot !== null) return;
    const nextData = res?.data || null;
    if (prev && nextData && prev.greedy && nextData.greedy) {
      lastChangeNote = `Güncellendi (Bütçe: ${cfg.budget}, r=${cfg.radius_km} km): Test kapsamı ${formatPercent(prev.greedy.test_fraction, 1)} → ${formatPercent(nextData.greedy.test_fraction, 1)} (${nextData.greedy.test_covered}/${nextData.greedy.test_total} yeni deprem)`;
    }
    setState((s) => ({
      aperture: {
        ...s.aperture,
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
      aperture: { ...s.aperture, status: "error", error: err.message }
    }));
    await mount(container, getState());
  }
}

export async function mount(container, state) {
  unmount();

  const ap = state.aperture;
  const cfg = ap.config;
  const result = ap.result;
  const events = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const activeStrategy = result ? (strategyView === "density" ? result.baseline : result.greedy) : null;
  const selectedRows = activeStrategy?.selected || [];

  const shouldAutoRun = events.length > 0 && !result && ap.status === "idle";

  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.aperture.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.aperture.title }),
      createElement("p", { className: "view-lead", textContent: TR.aperture.lead })
    ])
  ]);

  const verdict = buildApertureVerdict(
    result,
    shouldAutoRun ? "running" : ap.status,
    ap.experimentId,
    cfg
  );

  const ledger = createLedgerStrip([
    {
      label: "Eğitim kapsamı",
      value: activeStrategy ? formatPercent(activeStrategy.training_fraction, 1) : null,
      note: activeStrategy ? `${formatInteger(activeStrategy.training_covered)} / ${formatInteger(activeStrategy.training_total)} hedef` : "Hesaplanıyor",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"], state: "derived" }
    },
    {
      label: "Test kapsamı",
      value: activeStrategy ? formatPercent(activeStrategy.test_fraction, 1) : null,
      note: activeStrategy ? `${formatInteger(activeStrategy.test_covered)} / ${formatInteger(activeStrategy.test_total)} yeni kayıt` : "Hesaplanıyor",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"], state: "derived" }
    },
    {
      label: "Kullanılan pencere",
      value: result ? formatInteger(selectedRows.length) : null,
      note: `Bütçe: ${cfg.budget} · r = ${cfg.radius_km} km`,
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-21"], state: "derived" }
    },
    {
      label: "Yaklaşım garantisi",
      value: result ? formatPercent(result.approximation_lower_bound, 1) : null,
      note: result?.exact_optimum !== null && result?.exact_optimum !== undefined
        ? `Kesin en iyi: ${formatInteger(result.exact_optimum)}`
        : "Eğitim hedefi alt sınırı",
      provenance: { data_sources: [], method_sources: ["SRC-21"], state: "experimental" }
    }
  ]);

  const warning = createElement("div", { className: "notice" }, [
    createElement("div", { className: "notice-content" }, [
      createElement("span", { className: "muted", textContent: TR.aperture.warning })
    ]),
    createSourceBadge({ title: "Gözlem planlama sınırı", data_sources: [], method_sources: ["SRC-21", "SRC-23"], state: "experimental" })
  ]);

  const mapHost = createElement("div");
  const mapCard = createElement("section", { className: "map-card" }, [
    createElement("div", { className: "map-toolbar" }, [
      createElement("span", { className: "panel-label", textContent: "SEÇİLEN GÖZLEM PENCERELERİ" }),
      createSourceBadge({
        title: "APERTURE gözlem pencereleri",
        data_sources: ["SRC-01", "SRC-04"],
        method_sources: ["SRC-11", "SRC-21"],
        experiment_id: ap.experimentId,
        parameters: cfg,
        state: "derived"
      })
    ]),
    mapHost,
    createElement("div", { className: "map-legend" }, [
      createElement("div", { className: "legend-items" }, [
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--ring" }), "Açgözlü kapsama"]),
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--dashed" }), "Yoğunluk kıyaslaması"]),
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--heldout" }), "Test kayıtları"])
      ])
    ])
  ]);

  const flowStrip = createElement("div", { className: "module-flow", "aria-label": "Nasıl çalışır?" }, [
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "1" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Bütçe belirle" }),
        createElement("span", { className: "module-flow-desc", textContent: "Kaç sensör / uydu penceren var?" })
      ])
    ]),
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "2" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Çakışmadan dağıt" }),
        createElement("span", { className: "module-flow-desc", textContent: "Her pencere yeni alanı kapsar." })
      ])
    ]),
    createElement("div", { className: "module-flow-step" }, [
      createElement("span", { className: "module-flow-num", textContent: "3" }),
      createElement("div", { className: "module-flow-text" }, [
        createElement("span", { className: "module-flow-title", textContent: "Basit yöntemle kıyasla" }),
        createElement("span", { className: "module-flow-desc", textContent: "Yeni test depremlerinde farkı gör." })
      ])
    ])
  ]);

  const controls = createElement("aside", { className: "control-panel" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "SENSÖR PLANLAMA" }),
      createSourceBadge({ title: "Bütçe parametreleri", data_sources: [], method_sources: ["SRC-21"], state: "experimental" })
    ]),
    createElement("div", { className: "kpi-value", textContent: `${String(cfg.budget).padStart(2, "0")} / 30` }),
    createRangeControl({
      id: "ap-budget",
      label: "Sensör / uydu bütçesi",
      hint: "Haritaya toplam kaç adet gözlem penceresi yerleştirelim?",
      min: 1, max: 30, step: 1, value: cfg.budget,
      onChange: (v) => setState((s) => ({ aperture: { ...s.aperture, config: { ...s.aperture.config, budget: v } } }))
    }),
    createRangeControl({
      id: "ap-radius",
      label: "Görüş çapı (km)",
      hint: "Her pencere merkezinden kaç km uzağı kapsar?",
      min: 50, max: 1000, step: 25, value: cfg.radius_km, unit: "km",
      onChange: (v) => setState((s) => ({ aperture: { ...s.aperture, config: { ...s.aperture.config, radius_km: v } } }))
    }),
    createSegmentedControl({
      label: "Neyi maksimize etsin?",
      hint: "Farklı kümeleri yakalamak daha dengeli kapsama sağlar.",
      value: cfg.target_mode,
      options: [
        { value: "group", label: "Farklı kümeler" },
        { value: "event", label: "Toplam deprem" }
      ],
      onChange: (v) => setState((s) => ({ aperture: { ...s.aperture, config: { ...s.aperture.config, target_mode: v } } }))
    }),
    createSegmentedControl({
      label: "Haritada hangi planı gör?",
      hint: "Yeşil akıllı dağılımı, turuncu basit yoğunluğu gösterir.",
      value: strategyView,
      options: [
        { value: "coverage", label: "Akıllı dağılım" },
        { value: "density", label: "Basit yoğunluk" }
      ],
      onChange: (v) => { strategyView = v; mount(container, getState()); }
    }),
    createToggleRow({
      label: "Sensör halkaları",
      hint: "Seçilen gözlem alanlarının sınırlarını gösterir.",
      pressed: showWindows,
      onChange: (v) => { showWindows = v; mapInstance?.redraw(); }
    }),
    createToggleRow({
      label: "Geçmiş depremler",
      hint: "Plan yapılırken kullanılan eğitim olayları.",
      pressed: showTrain,
      onChange: (v) => { showTrain = v; mapInstance?.redraw(); }
    }),
    createToggleRow({
      label: "Yakalanan test depremleri",
      hint: "Pencerelerin yakaladığı son 5 günün yeni depremleri.",
      pressed: showTest,
      onChange: (v) => { showTest = v; mapInstance?.redraw(); }
    }),
    createElement("button", {
      type: "button",
      className: "btn btn-primary",
      disabled: ap.status === "running",
      textContent: ap.status === "running" ? TR.common.calculating : "Planı yeniden hesapla",
      onClick: () => executeAperture(container, getState().aperture.config)
    })
  ]);

  let statusNotice = null;
  if (ap.status === "error") {
    statusNotice = createElement("div", { className: "notice notice--error" }, [
      createSvgIcon("warning", "icon"),
      createElement("span", { textContent: ap.error || "APERTURE optimizasyonu çalıştırılamadı." })
    ]);
  }

  const marginalChart = createBarChart({
    title: TR.aperture.marginalTitle,
    items: (result?.greedy?.selected || []).map((s) => ({
      label: `#${s.order}`,
      value: s.marginal_gain,
      color: "#B4F797"
    })),
    valueLabel: "Ek kapsama",
    provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"], state: "derived" }
  });

  const comparison = createComparisonChart({
    title: TR.aperture.comparisonTitle,
    rows: result
      ? [
          {
            label: "Açgözlü kapsama (Eğitim)",
            value: result.greedy.training_fraction,
            displayValue: `${formatPercent(result.greedy.training_fraction)} (${result.greedy.training_covered}/${result.greedy.training_total})`,
            color: "#B4F797"
          },
          {
            label: "Yoğunluk kıyaslaması (Eğitim)",
            value: result.baseline.training_fraction,
            displayValue: `${formatPercent(result.baseline.training_fraction)} (${result.baseline.training_covered}/${result.baseline.training_total})`,
            color: "#FFB76C"
          },
          {
            label: "Açgözlü kapsama (Test)",
            value: result.greedy.test_fraction,
            displayValue: `${formatPercent(result.greedy.test_fraction)} (${result.greedy.test_covered}/${result.greedy.test_total})`,
            color: "#76DBD4"
          },
          {
            label: "Yoğunluk kıyaslaması (Test)",
            value: result.baseline.test_fraction,
            displayValue: `${formatPercent(result.baseline.test_fraction)} (${result.baseline.test_covered}/${result.baseline.test_total})`,
            color: "#F5E7B0"
          }
        ]
      : [],
    note: TR.aperture.inSampleDisclosure,
    provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"], state: "derived" }
  });

  const tablePanel = createElement("section", { className: "panel" }, [
    createElement("div", { className: "panel-header" }, [
      createElement("h3", { className: "panel-title", textContent: TR.aperture.tableTitle }),
      createSourceBadge({ title: TR.aperture.tableTitle, data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"], state: "derived" })
    ]),
    createSortableTable({
      caption: "Seçilen gözlem pencereleri",
      columns: [
        { key: "order", label: "Sıra", sortable: true, numeric: true },
        { key: "event_id", label: "Kayıt kimliği", sortable: true },
        { key: "lat", label: "Enlem", sortable: true, numeric: true, render: (r) => formatCoord(r.lat, "K", "G", 2) },
        { key: "lon", label: "Boylam", sortable: true, numeric: true, render: (r) => formatCoord(r.lon, "D", "B", 2) },
        { key: "marginal_gain", label: "Ek kapsama", sortable: true, numeric: true, render: (r) => formatInteger(r.marginal_gain) },
        { key: "cumulative_gain", label: "Toplam", sortable: true, numeric: true, render: (r) => formatInteger(r.cumulative_gain) },
        {
          key: "src",
          label: "Kaynak",
          render: (r) => createSourceBadge({ title: `Pencere #${r.order}`, data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"], event_ids: [r.event_id] })
        }
      ],
      rows: selectedRows
    })
  ]);

  const theoryNote = createElement("p", {
    className: "muted",
    style: "font-size:0.85rem; line-height:1.6;",
    textContent: result
      ? `Açgözlü maksimum kapsama algoritması alt-modüler fonksiyonlar için teorik olarak en iyi olası çözümün en az (1 − 1/e) ≈ %63,2’sini garanti eder. Bu çalıştırmada eğitim hedefi alt sınırı ${formatPercent(result.approximation_lower_bound, 1)}${result.exact_optimum !== null && result.exact_optimum !== undefined ? `, kesin en iyi değer ${formatInteger(result.exact_optimum)}` : ""} olarak raporlanmıştır.`
      : "Açgözlü maksimum kapsama algoritması alt-modüler fonksiyonlar için teorik olarak en iyi olası çözümün en az (1 − 1/e) ≈ %63,2’sini garanti eder."
  });

  const marginalAccordion = createAccordion({
    title: "Adım adım katkı grafiği ve teori notu",
    subtitle: "Her ek pencerenin marjinal kazancı ve (1 − 1/e) yaklaşım garantisi",
    meta: result?.approximation_lower_bound != null ? `Alt sınır: ${formatPercent(result.approximation_lower_bound, 1)}` : null,
    open: false,
    content: createElement("div", { className: "stack" }, [marginalChart, theoryNote])
  });

  const tableAccordion = createAccordion({
    title: "Seçilen koordinat listesi (enlem / boylam)",
    subtitle: "Her sensör penceresinin ek kapsama katkısı",
    meta: result ? `${formatInteger(selectedRows.length)} nokta` : null,
    open: true,
    content: tablePanel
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
    comparison,
    tableAccordion,
    marginalAccordion,
    warning
  );

  mapInstance = createMap(mapHost, {
    ariaLabel: "APERTURE gözlem pencereleri haritası",
    onRender: (ctx, viewport) => {
      const hasCountries = drawCountries(ctx, state.worldMap, viewport);
      drawGraticule(ctx, viewport);
      if (showTrain && events.length) {
        drawEvents(ctx, events, { viewport });
      }
      if (showWindows && result) {
        if (strategyView === "coverage") {
          drawCoverage(ctx, result.greedy.selected, result.radius_km, viewport, {
            strokeColor: "#B4F797",
            dashed: false
          });
        } else {
          drawCoverage(ctx, result.baseline.selected, result.radius_km, viewport, {
            strokeColor: "#FFB76C",
            dashed: true
          });
        }
      }
      if (showTest && result?.greedy?.covered_test_ids?.length) {
        const testSet = new Set(result.greedy.covered_test_ids);
        const testEvs = events.filter((e) => testSet.has(e.id));
        drawEvents(ctx, testEvs, { viewport, mode: "heldout" });
      }
      const chips = [];
      if (!hasCountries) chips.push(TR.common.missingBasemap);
      if (!result && !shouldAutoRun) chips.push("Optimize etmek için düğmeye basın");
      if (ap.status === "running" || shouldAutoRun) chips.push(TR.common.calculating);
      mapInstance.setStatusChips(chips);
    }
  });

  if (shouldAutoRun) {
    queueMicrotask(() => executeAperture(container, cfg));
  }
}

export function unmount() {
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
    if (getState().aperture.status === "running") {
      setState((s) => ({
        aperture: { ...s.aperture, status: s.aperture.result ? "ready" : "idle" }
      }));
    }
  }
  if (mapInstance) {
    mapInstance.destroy();
    mapInstance = null;
  }
}
