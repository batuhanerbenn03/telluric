import {
  createElement,
  createSvgIcon,
  formatInteger,
  formatPercent,
  formatSigned,
  formatUtc,
  truncateHash
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { experimentCsvUrl, experimentExportUrl, getExperiments } from "../api.js";
import { createSortableTable } from "../components/table.js";
import { createSourceBadge } from "../components/source-badge.js";

function summarizeExperiment(row) {
  if (row?.summary && typeof row.summary === "string") {
    return row.summary;
  }
  const s = row?.summary;
  if (s && typeof s === "object") {
    if (row.engine === "strata" && s.cluster_count !== undefined) {
      return `${formatInteger(s.cluster_count)} küme · ${formatInteger(s.event_count)} kayıt`;
    }
    if (row.engine === "orbit" && s.test_ig !== undefined) {
      return `Test IG: ${formatSigned(s.test_ig, 3)} nats/olay`;
    }
    if (row.engine === "aperture" && s.test_fraction !== undefined) {
      return `Test kapsamı: ${formatPercent(s.test_fraction, 1)}`;
    }
  }
  const p = row?.parameters || {};
  if (row?.engine === "strata" && p.eps_km !== undefined) {
    return `${p.eps_km} km · ${p.eps_hours} sa · ≥${p.min_samples} kayıt`;
  }
  if (row?.engine === "orbit" && p.weights) {
    const w = p.weights === "group" ? "Küme eşit" : "Kayıt eşit";
    const rep = p.replay === "revision_filtered" ? "güncellenenler hariç" : "olay zamanı";
    return `${w} · ${rep}`;
  }
  if (row?.engine === "aperture" && p.budget !== undefined) {
    return `Bütçe ${p.budget} · r = ${p.radius_km ?? "—"} km`;
  }
  return "Parametre kaydı mevcut";
}

export async function mount(container) {
  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.experiments.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.experiments.title }),
      createElement("p", { className: "view-lead", textContent: TR.experiments.lead })
    ])
  ]);

  const body = createElement("section", { className: "panel" }, [
    createElement("div", { className: "state-box" }, [
      createElement("div", { className: "spinner", "aria-hidden": "true" }),
      createElement("span", { textContent: TR.common.loading })
    ])
  ]);

  container.replaceChildren(header, body);

  try {
    const res = await getExperiments();
    const raw = res?.data;
    const rows = Array.isArray(raw) ? raw : (raw?.experiments || []);
    const table = createSortableTable({
      caption: "Kaydedilmiş deney kayıtları",
      initialSort: { key: "created_utc", dir: "desc" },
      emptyText: "Henüz kaydedilmiş deney bulunmuyor. STRATA, ORBIT veya APERTURE çalıştırarak oluşturabilirsiniz.",
      columns: [
        { key: "engine", label: "Motor", sortable: true, render: (r) => createElement("span", { className: "mono", textContent: (r.engine || "—").toUpperCase() }) },
        { key: "summary", label: "Sonuç özeti", render: (r) => summarizeExperiment(r) },
        { key: "experiment_id", label: "Deney kimliği", sortable: true, render: (r) => createElement("span", { className: "mono muted", textContent: truncateHash(r.experiment_id, 8, 6) }) },
        { key: "created_utc", label: "Tarih (UTC)", sortable: true, render: (r) => formatUtc(r.created_utc) },
        {
          key: "actions",
          label: "Dışa aktarma",
          render: (r) => createElement("div", { className: "row", style: "gap: 6px;" }, [
            createElement("a", {
              href: experimentExportUrl(r.experiment_id),
              className: "btn btn-sm",
              download: ""
            }, [createSvgIcon("download", "icon icon-sm"), "JSON"]),
            createElement("a", {
              href: experimentCsvUrl(r.experiment_id),
              className: "btn btn-sm btn-ghost",
              download: ""
            }, "CSV"),
            createSourceBadge({
              title: `Deney ${truncateHash(r.experiment_id, 8, 4)}`,
              data_sources: ["SRC-01"],
              method_sources: r.engine === "strata" ? ["SRC-11", "SRC-12", "SRC-13"] : r.engine === "orbit" ? ["SRC-14", "SRC-18", "SRC-19", "SRC-20"] : ["SRC-11", "SRC-21"],
              experiment_id: r.experiment_id,
              parameters: r.parameters || {}
            })
          ])
        }
      ],
      rows
    });
    body.replaceChildren(table);
  } catch (err) {
    body.replaceChildren(createElement("div", { className: "notice notice--error" }, [
      createSvgIcon("warning", "icon"),
      createElement("span", { textContent: err.message || "Deney listesi alınamadı." })
    ]));
  }
}

export function unmount() {}
