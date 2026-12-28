import {
  createElement,
  createSvgIcon,
  formatCoord,
  formatDistanceKm,
  formatInteger,
  formatMagnitude,
  formatUtc,
  haversineKm,
  safeUsgsUrl
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { getState, setState } from "../store.js";
import { refreshSources } from "../api.js";
import { createMetric } from "../components/metric.js";
import { createSourceBadge } from "../components/source-badge.js";
import { createSortableTable } from "../components/table.js";
import { createAccordion, createAccordionGroup } from "../components/accordion.js";
import { startTutorial } from "../components/tutorial.js";
import { createMap, drawCountries, drawGraticule } from "../maps/base-map.js";
import { createGlobe3D } from "../maps/globe3d.js";
import { drawEvents, drawIzmirMarker } from "../maps/event-layer.js";
import { attachMapInteraction } from "../maps/interaction.js";
import { createTimelineChart } from "../charts/timeline.js";

let mapInstance = null;
let globeInstance = null;
let detachInteraction = null;
let renderedPoints = [];
let viewMode = "2d"; // "2d" | "3d"

function getFocusCoords(focusCity) {
  if (!focusCity) return null;
  const lat = Number(focusCity.latitude ?? focusCity.lat);
  const lon = Number(focusCity.longitude ?? focusCity.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon, name: focusCity.name || "İzmir", plate: focusCity.plate || "35" };
}

function buildEventDetail(event, focus) {
  if (!event) {
    return createElement("div", { className: "event-detail-card" }, [
      createElement("div", { className: "row-between" }, [
        createElement("span", { className: "panel-label", textContent: TR.observatory.selectedEvent }),
        createSourceBadge({ title: TR.observatory.selectedEvent, data_sources: ["SRC-01"], method_sources: ["SRC-08", "SRC-09"] })
      ]),
      createElement("p", { className: "muted", textContent: TR.observatory.noEventSelected })
    ]);
  }

  const dist = focus ? haversineKm(event.lat, event.lon, focus.lat, focus.lon) : null;
  const usgsUrl = safeUsgsUrl(event.url);

  return createElement("div", { className: "event-detail-card" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: TR.observatory.selectedEvent }),
      createSourceBadge({ title: TR.observatory.selectedEvent, data_sources: ["SRC-01"], method_sources: ["SRC-08", "SRC-09"] })
    ]),
    createElement("h3", { className: "event-place", textContent: event.place || event.id }),
    createElement("dl", { className: "kv-list" }, [
      createElement("dt", { textContent: "Büyüklük" }),
      createElement("dd", { className: "mono", textContent: formatMagnitude(event.mag, event.mag_type) }),
      createElement("dt", { textContent: "Derinlik" }),
      createElement("dd", { className: "mono", textContent: formatDistanceKm(event.depth_km, 1) }),
      createElement("dt", { textContent: "Kaynak zamanı" }),
      createElement("dd", { className: "mono", textContent: formatUtc(event.time_ms) }),
      createElement("dt", { textContent: "İzmir uzaklığı" }),
      createElement("dd", { className: "mono", textContent: formatDistanceKm(dist, 1) }),
      createElement("dt", { textContent: "Kayıt kimliği" }),
      createElement("dd", { className: "mono", textContent: event.id }),
      createElement("dt", { textContent: "İnceleme durumu" }),
      createElement("dd", { className: "mono", textContent: event.status || TR.common.missingValue })
    ]),
    usgsUrl
      ? createElement("a", {
          href: usgsUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          className: "btn btn-sm"
        }, [createSvgIcon("external", "icon icon-sm"), TR.actions.openUsgs])
      : null
  ]);
}

export async function mount(container, state) {
  unmount();

  const events = Array.isArray(state.catalog?.events) ? state.catalog.events : [];
  const generatedMs = state.catalog?.generated_ms ?? null;
  const focus = getFocusCoords(state.focusCity);
  const timelineRange = state.timelineRange;

  const visibleEvents = timelineRange
    ? events.filter((e) => e.time_ms >= timelineRange.start && e.time_ms < timelineRange.end)
    : events;

  let maxEvent = null;
  let nearestDist = null;
  let nearestEvent = null;
  for (const e of events) {
    if (!maxEvent || (e.mag ?? -Infinity) > (maxEvent.mag ?? -Infinity)) {
      maxEvent = e;
    }
    if (focus) {
      const d = haversineKm(e.lat, e.lon, focus.lat, focus.lon);
      if (d !== null && (nearestDist === null || d < nearestDist)) {
        nearestDist = d;
        nearestEvent = e;
      }
    }
  }

  const selectedEvent = events.find((e) => e.id === state.selectedEventId) || maxEvent || null;

  // Header
  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.observatory.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.observatory.title }),
      createElement("p", {
        className: "view-lead",
        textContent: TR.observatory.lead
      })
    ]),
    createElement("div", { className: "row" }, [
      createElement("a", {
        href: "#/story",
        className: "btn btn-primary",
        textContent: "3B Hikâyeyi Başlat →"
      }),
      createElement("a", {
        href: "#/strata",
        className: "btn",
        textContent: "1. Hemen dene: Grupla"
      }),
      createElement("button", {
        type: "button",
        className: "btn btn-ghost",
        textContent: "1 dakikalık tur",
        onClick: () => startTutorial()
      })
    ])
  ]);

  // 3-Step Interactive Journey Strip
  const journeySteps = [
    {
      href: "#/strata",
      code: "ADIM 1 · STRATA",
      title: "Yakın depremleri grupla",
      desc: "Tıkla: yakın yer ve zamanda olan depremler aynı renge boyanır.",
      meta: "Renkleri değiştirip gör →"
    },
    {
      href: "#/orbit",
      code: "ADIM 2 · ORBIT",
      title: "Geçmişle geleceği test et",
      desc: "Tıkla: eski verinin yeni depremleri kaç kat iyi bulduğunu gör.",
      meta: "Sonucu test et →"
    },
    {
      href: "#/aperture",
      code: "ADIM 3 · APERTURE",
      title: "8 sensörü yerleştir",
      desc: "Tıkla: sensör halkaları haritada en verimli yerlere yerleşsin.",
      meta: "Halkaları yerleştir →"
    }
  ];

  const journeyStrip = createElement(
    "section",
    { className: "journey-grid", "aria-label": "Üç adımlı keşif akışı" },
    journeySteps.map((step) =>
      createElement("a", { href: step.href, className: "journey-card" }, [
        createElement("span", { className: "journey-step", textContent: step.code }),
        createElement("h2", { className: "journey-title", textContent: step.title }),
        createElement("p", { className: "journey-desc", textContent: step.desc }),
        createElement("span", { className: "journey-meta", textContent: step.meta })
      ])
    )
  );

  // Honest loading / error banner
  let stateBanner = null;
  if (state.catalogStatus === "loading") {
    stateBanner = createElement("div", { className: "notice notice--info" }, [
      createElement("div", { className: "spinner", "aria-hidden": "true" }),
      createElement("span", { textContent: TR.common.loading })
    ]);
  } else if (state.catalogStatus === "error") {
    stateBanner = createElement("div", { className: "notice notice--error" }, [
      createSvgIcon("warning", "icon"),
      createElement("div", { className: "notice-content" }, [
        createElement("strong", { textContent: TR.common.noSnapshot }),
        createElement("span", { textContent: state.catalogError || "Sunucudan katalog verisi alınamadı." })
      ])
    ]);
  }

  // KPI strip
  const kpiGrid = createElement("section", { className: "kpi-grid", "aria-label": "Temel gözlem göstergeleri" }, [
    createMetric({
      label: TR.observatory.kpis.count,
      value: state.catalog ? formatInteger(events.length) : null,
      description: state.catalog ? `Ham kayıt: ${formatInteger(state.catalog.raw_count)}` : "USGS · Son bir ay",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-08", "SRC-09"], state: "verified" }
    }),
    createMetric({
      label: TR.observatory.kpis.maxMag,
      value: maxEvent ? formatMagnitude(maxEvent.mag, maxEvent.mag_type) : null,
      description: maxEvent?.place || "Katalogdaki en yüksek büyüklük",
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-09"], state: "verified" }
    }),
    createMetric({
      label: TR.observatory.kpis.nearestIzmir,
      value: nearestDist !== null ? formatDistanceKm(nearestDist, 1) : null,
      description: nearestEvent ? `Kayıt: ${nearestEvent.id}` : "İzmir referans noktasına mesafe",
      provenance: { data_sources: ["SRC-01", "SRC-03"], method_sources: ["SRC-11"], state: "derived" }
    }),
    createMetric({
      label: TR.observatory.kpis.dataTime,
      value: generatedMs ? formatUtc(generatedMs, true) : null,
      description: generatedMs ? formatUtc(generatedMs).slice(11) : "USGS üretim zamanı",
      smallValue: true,
      provenance: { data_sources: ["SRC-01"], method_sources: ["SRC-09"], state: "verified" }
    })
  ]);

  // Map container
  const mapHost = createElement("div");
  const detailHost = createElement("div", {}, [buildEventDetail(selectedEvent, focus)]);

  const mapCard = createElement("section", { className: "map-card" }, [
    createElement("div", { className: "map-toolbar" }, [
      createElement("div", { className: "row", style: "gap: 8px;" }, [
        createElement("span", { className: "panel-label", textContent: "KÜRESEL GÖZLEM HARİTASI" }),
        createElement("span", { className: "mono muted", style: "font-size:0.75rem;", textContent: `${formatInteger(visibleEvents.length)} kayıt` })
      ]),
      createElement("div", { className: "row", style: "gap: 8px;" }, [
        createElement("div", { className: "segmented", role: "group", "aria-label": "Harita boyutu", style: "width:auto;" }, [
          createElement("button", {
            type: "button",
            "aria-pressed": String(viewMode === "2d"),
            textContent: "2B Harita",
            onClick: () => { if (viewMode !== "2d") { viewMode = "2d"; mount(container, getState()); } }
          }),
          createElement("button", {
            type: "button",
            "aria-pressed": String(viewMode === "3d"),
            textContent: "3B Küre",
            onClick: () => { if (viewMode !== "3d") { viewMode = "3d"; mount(container, getState()); } }
          })
        ]),
        createElement("button", {
          type: "button",
          className: "btn btn-sm",
          onClick: async () => {
            try {
              await refreshSources();
            } catch {
              // handled via header state
            }
          }
        }, [createSvgIcon("refresh", "icon icon-sm"), TR.actions.refresh]),
        createSourceBadge({ title: "Ülke sınırları ve harita projeksiyonu", data_sources: ["SRC-01", "SRC-04"], method_sources: ["SRC-22"], state: "verified" })
      ])
    ]),
    mapHost,
    createElement("div", { className: "map-legend" }, [
      createElement("div", { className: "legend-items" }, [
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--observed" }), "Gözlenen kayıt"]),
        createElement("span", { className: "legend-item" }, [createElement("span", { className: "swatch swatch--izmir" }), "İzmir referansı"])
      ]),
      createElement("span", { className: "muted", style: "font-size:0.7rem;", textContent: "Plate Carrée (gösterim) · Haversine (mesafe)" })
    ]),
    createAccordion({
      title: "Haritadaki deprem kayıtları (tablo)",
      subtitle: "Sıralanabilir ham USGS listesi",
      meta: `${formatInteger(visibleEvents.length)} kayıt`,
      open: false,
      content: createSortableTable({
        caption: "Haritada gösterilen deprem kayıtları",
        initialSort: { key: "time_ms", dir: "desc" },
        columns: [
          { key: "id", label: "Kayıt kimliği", sortable: true },
          { key: "place", label: "Konum", sortable: true },
          { key: "mag", label: "Büyüklük", sortable: true, numeric: true, render: (r) => formatMagnitude(r.mag, r.mag_type) },
          { key: "depth_km", label: "Derinlik", sortable: true, numeric: true, render: (r) => formatDistanceKm(r.depth_km, 1) },
          { key: "time_ms", label: "UTC", sortable: true, render: (r) => formatUtc(r.time_ms) },
          {
            key: "src",
            label: "Kaynak",
            render: () => createSourceBadge({ title: "USGS kaydı", data_sources: ["SRC-01"], method_sources: ["SRC-08", "SRC-09"] })
          }
        ],
        rows: visibleEvents.slice(0, 120)
      })
    })
  ]);

  // Right sidebar
  const latestData = state.latestEvent?.event || state.latestEvent?.events?.[0] || state.latestEvent || null;
  const sidePanel = createElement("div", { className: "stack" }, [
    detailHost,
    createElement("section", { className: "panel stack" }, [
      createElement("div", { className: "row-between" }, [
        createElement("span", { className: "panel-label", textContent: TR.observatory.latestEvent }),
        createSourceBadge({ title: TR.observatory.latestEvent, data_sources: ["SRC-02"], method_sources: ["SRC-10"], state: "verified" })
      ]),
      latestData && latestData.id
        ? createElement("div", { className: "stack", style: "gap: 6px;" }, [
            createElement("button", {
              type: "button",
              className: "recent-quake-row is-latest",
              onClick: () => {
                setState({ selectedEventId: latestData.id });
                detailHost.replaceChildren(buildEventDetail(latestData, focus));
                mapInstance?.redraw();
              }
            }, [
              createElement("span", { className: "mini-item-label", textContent: `● EN SON · ${latestData.place || latestData.id}` }),
              createElement("span", { className: "mini-item-value mono", textContent: `${formatMagnitude(latestData.mag, latestData.mag_type)} · ${formatUtc(latestData.time_ms)}` })
            ]),
            ...[...events]
              .sort((a, b) => (b.time_ms || 0) - (a.time_ms || 0))
              .slice(0, 5)
              .filter((ev) => ev.id !== latestData.id)
              .slice(0, 4)
              .map((ev) =>
                createElement("button", {
                  type: "button",
                  className: "recent-quake-row",
                  onClick: () => {
                    setState({ selectedEventId: ev.id });
                    detailHost.replaceChildren(buildEventDetail(ev, focus));
                    mapInstance?.redraw();
                  }
                }, [
                  createElement("span", { className: "mini-item-label", textContent: ev.place || ev.id }),
                  createElement("span", { className: "mini-item-value mono", textContent: `${formatMagnitude(ev.mag, ev.mag_type)} · ${formatUtc(ev.time_ms)}` })
                ])
              )
          ])
        : createElement("p", { className: "muted", style: "font-size:0.75rem;", textContent: "Son kayıt verisi henüz alınamadı." })
    ]),
    createElement("section", { className: "panel stack" }, [
      createElement("div", { className: "row-between" }, [
        createElement("span", { className: "panel-label", textContent: TR.observatory.izmirFocus }),
        createSourceBadge({ title: TR.observatory.izmirFocus, data_sources: ["SRC-03"], method_sources: ["SRC-11"], state: "verified" })
      ]),
      focus
        ? createElement("div", { className: "mini-list" }, [
            createElement("div", { className: "mini-item" }, [
              createElement("span", { className: "mini-item-label", textContent: `Plaka ${focus.plate} · ${focus.name}` }),
              createElement("span", { className: "mini-item-value", textContent: `${formatCoord(focus.lat, "K", "G")} · ${formatCoord(focus.lon, "D", "B")}` })
            ])
          ])
        : createElement("p", { className: "muted", style: "font-size:0.75rem;", textContent: "İzmir referans verisi henüz alınamadı." })
    ])
  ]);

  const workspace = createElement("div", { className: "workspace-grid" }, [mapCard, sidePanel]);

  // Timeline
  const timeline = createTimelineChart({
    events,
    generatedMs,
    selectedRange: timelineRange,
    onSelectRange: (range) => {
      setState({ timelineRange: range });
      mount(container, getState());
    },
    provenance: { title: TR.observatory.timelineTitle, data_sources: ["SRC-01"], method_sources: ["SRC-09"] }
  });

  // FAQ / "Bu araç ne işe yarar?"
  const faqSection = createElement("section", { className: "stack", "aria-label": "Bu araç ne işe yarar?" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "panel-label", textContent: "BU ARAÇ NE İŞE YARAR?" }),
      createSourceBadge({ title: "Bilimsel sınırlar ve kaynaklar", data_sources: ["SRC-01"], method_sources: ["SRC-23"], state: "experimental" })
    ]),
    createAccordionGroup(
      [
        {
          title: "Bu bir deprem tahmini aracı mıdır?",
          subtitle: "Bilimsel sınırlar",
          content: createElement("p", {
            className: "muted",
            textContent: "Hayır. TELLURIC geriye dönük bir bilimsel araştırma ve gözlem aracıdır. Gelecekteki depremlerin zamanını, yerini veya büyüklüğünü tahmin etmez; erken uyarı ya da hasar değerlendirmesi amacı taşımaz."
          })
        },
        {
          title: "Veriler nereden geliyor, sahte kayıt var mı?",
          subtitle: "100% gerçek USGS akışı",
          content: createElement("p", {
            className: "muted",
            textContent: "Tüm sayılar ve harita noktaları doğrudan ABD Jeoloji Araştırmaları Kurumu (USGS) kataloglarından alınır. Örnek, uydurma veya sabit yazılmış hiçbir deprem kaydı kullanılmaz; her metrik kaynak rozetiyle ([SRC-xx]) doğrulanabilir."
          })
        },
        {
          title: "Kullanmak için Colab, Python kurulumu veya GPU gerekir mi?",
          subtitle: "Tarayıcıda sıfır kurulum",
          content: createElement("p", {
            className: "muted",
            textContent: "Hayır. Tüm hesaplamalar hafif yerel/sunucu Python çekirdeğinde saniyeler içinde tamamlanır; tarayıcınız yalnızca sonuçları çizer. Colab, GPU veya ağır bağımlılık gerektirmez."
          })
        },
        {
          title: "Sonuçları raporlamak için dışa aktarabilir miyim?",
          subtitle: "JSON ve CSV çıktıları",
          content: createElement("p", {
            className: "muted",
            textContent: "Evet. Çalıştırdığınız deneylerin kimlikleri, seçili parametreleri ve ham ölçüm tabloları JSON ve CSV biçiminde incelenebilir ve dışa aktarılabilir; böylece aynı anlık görüntü üzerinde sonuçlar yeniden üretilebilir."
          })
        }
      ],
      { ariaLabel: "Sık sorulan sorular" }
    )
  ]);

  container.replaceChildren(
    header,
    ...(stateBanner ? [stateBanner] : []),
    journeyStrip,
    kpiGrid,
    workspace,
    timeline,
    faqSection
  );

  if (viewMode === "3d") {
    globeInstance = createGlobe3D(mapHost, {
      worldMap: state.worldMap,
      events: visibleEvents,
      focusCity: state.focusCity
    });
  } else {
    // Create Canvas map
    mapInstance = createMap(mapHost, {
      ariaLabel: "Küresel deprem gözlem haritası",
      onRender: (ctx, viewport) => {
        const hasCountries = drawCountries(ctx, state.worldMap, viewport);
        drawGraticule(ctx, viewport);
        renderedPoints = drawEvents(ctx, visibleEvents, {
          viewport,
          selectedId: selectedEvent?.id || null
        });

        // Highlight the 5 most recent real earthquakes right on the map!
        const recentTop = [...visibleEvents]
          .sort((a, b) => (b.time_ms || 0) - (a.time_ms || 0))
          .slice(0, 5);
        const recentRank = new Map(recentTop.map((ev, i) => [ev.id, i]));
        for (const pt of renderedPoints) {
          const rank = recentRank.get(pt.event?.id);
          if (rank === undefined) continue;
          ctx.save();
          if (rank === 0) {
            ctx.strokeStyle = "#FFE082";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, (pt.r || 4) + 7, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = "#FFE082";
            ctx.font = "700 10px 'Cascadia Code', monospace";
            ctx.textAlign = "left";
            ctx.fillText(`SON ${formatMagnitude(pt.event.mag)}`, pt.x + (pt.r || 4) + 11, pt.y + 3);
          } else {
            ctx.strokeStyle = "rgba(180, 247, 151, 0.72)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, (pt.r || 4) + 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        drawIzmirMarker(ctx, state.focusCity, viewport);

        const chips = [];
        if (!hasCountries) chips.push(TR.common.missingBasemap);
        if (state.catalogStatus === "ready" && !visibleEvents.length) chips.push(TR.common.empty);
        mapInstance.setStatusChips(chips);
      }
    });

    detachInteraction = attachMapInteraction(mapInstance.canvas, {
      getRenderedPoints: () => renderedPoints,
      onSelect: (ev) => {
        setState({ selectedEventId: ev.id });
        detailHost.replaceChildren(buildEventDetail(ev, focus));
        mapInstance.redraw();
      }
    });
  }
}

export function unmount() {
  if (detachInteraction) {
    detachInteraction();
    detachInteraction = null;
  }
  if (mapInstance) {
    mapInstance.destroy();
    mapInstance = null;
  }
  if (globeInstance) {
    globeInstance.destroy();
    globeInstance = null;
  }
  renderedPoints = [];
}
