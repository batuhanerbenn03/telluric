import { createElement, formatInteger } from "../format.js";
import { TR } from "../i18n-tr.js";
import { createSourceBadge } from "../components/source-badge.js";
import { hideTooltip, showTooltip } from "../components/tooltip.js";
import { createSortableTable } from "../components/table.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function createBarChart({
  title,
  items,
  valueLabel = "Değer",
  color = "#B4F797",
  provenance
}) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    return createElement("section", { className: "panel" }, [
      createElement("div", { className: "panel-header" }, [
        createElement("span", { className: "panel-title", textContent: title }),
        provenance ? createSourceBadge({ title, ...provenance }) : null
      ]),
      createElement("p", { className: "muted", textContent: TR.common.empty })
    ]);
  }

  const maxVal = Math.max(1, ...list.map((d) => Number(d.value) || 0));
  const w = 520;
  const h = 210;
  const padL = 40;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const step = plotW / list.length;
  const barW = Math.max(8, Math.min(44, step - 8));

  const svg = svgEl("svg", {
    viewBox: `0 0 ${w} ${h}`,
    class: "chart-svg",
    role: "img",
    "aria-label": title
  });

  svg.appendChild(svgEl("line", {
    x1: padL, y1: padT + plotH, x2: padL + plotW, y2: padT + plotH,
    stroke: "#354A41", "stroke-width": 1
  }));

  list.forEach((item, idx) => {
    const val = Math.max(0, Number(item.value) || 0);
    const bh = (val / maxVal) * plotH;
    const x = padL + idx * step + (step - barW) / 2;
    const y = padT + plotH - bh;

    const rect = svgEl("rect", {
      x, y, width: barW, height: bh, rx: 3,
      fill: item.color || color,
      tabindex: "0",
      "aria-label": `${item.label}: ${val}`
    });
    const tip = `${item.label} · ${valueLabel}: ${formatInteger(val)}`;
    rect.addEventListener("pointerenter", () => showTooltip(tip, rect));
    rect.addEventListener("pointerleave", hideTooltip);
    rect.addEventListener("focus", () => showTooltip(tip, rect));
    rect.addEventListener("blur", hideTooltip);
    svg.appendChild(rect);

    const valTxt = svgEl("text", {
      x: x + barW / 2, y: Math.max(12, y - 5), "text-anchor": "middle",
      fill: "#F3F6EE", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
    });
    valTxt.textContent = formatInteger(val);
    svg.appendChild(valTxt);

    const lbl = svgEl("text", {
      x: x + barW / 2, y: h - 12, "text-anchor": "middle",
      fill: "#B6C3BC", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
    });
    lbl.textContent = String(item.label).slice(0, 10);
    svg.appendChild(lbl);
  });

  const table = createSortableTable({
    caption: title,
    columns: [
      { key: "label", label: "Kategori", sortable: true },
      { key: "value", label: valueLabel, sortable: true, numeric: true, render: (r) => formatInteger(r.value) }
    ],
    rows: list
  });

  return createElement("section", { className: "panel" }, [
    createElement("div", { className: "panel-header" }, [
      createElement("h3", { className: "panel-title", textContent: title }),
      provenance ? createSourceBadge({ title, ...provenance }) : null
    ]),
    createElement("div", { className: "chart-box" }, [svg]),
    createElement("details", { className: "table-disclosure" }, [
      createElement("summary", { textContent: TR.actions.showTable }),
      table
    ])
  ]);
}
