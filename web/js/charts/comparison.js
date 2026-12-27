import { createElement } from "../format.js";
import { TR } from "../i18n-tr.js";
import { createSourceBadge } from "../components/source-badge.js";
import { createSortableTable } from "../components/table.js";

export function createComparisonChart({ title, rows, provenance, note = "" }) {
  const list = Array.isArray(rows) ? rows : [];
  const maxVal = Math.max(0.001, ...list.map((r) => Math.abs(Number(r.value) || 0)));

  const barsContainer = createElement("div", { className: "stack", style: "gap: 14px;" },
    list.map((r) => {
      const val = Number(r.value) || 0;
      const pct = Math.min(100, (Math.abs(val) / maxVal) * 100);
      return createElement("div", { className: "stack", style: "gap: 6px;" }, [
        createElement("div", { className: "row-between" }, [
          createElement("span", { className: "secondary", style: "font-size:0.8125rem;", textContent: r.label }),
          createElement("span", { className: "mono", style: "font-size:0.8125rem;", textContent: r.displayValue ?? String(val) })
        ]),
        createElement("div", {
          style: "height: 12px; width: 100%; background: #0D1513; border: 1px solid #253630; border-radius: 999px; overflow: hidden;"
        }, [
          createElement("div", {
            style: `height: 100%; width: ${pct.toFixed(1)}%; background: ${r.color || "#B4F797"}; border-radius: 999px;`
          })
        ])
      ]);
    })
  );

  const table = createSortableTable({
    caption: title,
    columns: [
      { key: "label", label: "Ölçüt", sortable: true },
      { key: "displayValue", label: "Değer", sortable: true, numeric: true, sortValue: (r) => r.value }
    ],
    rows: list
  });

  return createElement("section", { className: "panel" }, [
    createElement("div", { className: "panel-header" }, [
      createElement("h3", { className: "panel-title", textContent: title }),
      provenance ? createSourceBadge({ title, ...provenance }) : null
    ]),
    barsContainer,
    note ? createElement("p", { className: "muted", style: "font-size:0.75rem; margin-top:12px;", textContent: note }) : null,
    createElement("details", { className: "table-disclosure" }, [
      createElement("summary", { textContent: TR.actions.showTable }),
      table
    ])
  ]);
}
