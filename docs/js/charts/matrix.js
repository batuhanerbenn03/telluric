import { createElement, formatSigned } from "../format.js";
import { TR } from "../i18n-tr.js";
import { createSourceBadge } from "../components/source-badge.js";
import { hideTooltip, showTooltip } from "../components/tooltip.js";
import { createSortableTable } from "../components/table.js";
import { densityColor } from "../maps/density-layer.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function createValidationMatrix({ title, candidates, selected, provenance }) {
  const list = Array.isArray(candidates) ? candidates : [];
  if (!list.length) {
    return createElement("section", { className: "panel" }, [
      createElement("div", { className: "panel-header" }, [
        createElement("h3", { className: "panel-title", textContent: title }),
        provenance ? createSourceBadge({ title, ...provenance }) : null
      ]),
      createElement("p", { className: "muted", textContent: TR.common.empty })
    ]);
  }

  const kappas = [...new Set(list.map((c) => c.kappa))].sort((a, b) => a - b);
  const alphas = [...new Set(list.map((c) => c.alpha))].sort((a, b) => a - b);
  const lookup = new Map();
  for (const c of list) {
    lookup.set(`${c.kappa}|${c.alpha}`, c.validation_ig);
  }

  const scores = list.map((c) => c.validation_ig).filter(Number.isFinite);
  const minS = Math.min(...scores, 0);
  const maxS = Math.max(...scores, 0.5);
  const span = Math.max(1e-6, maxS - minS);

  const cellW = 68;
  const cellH = 38;
  const padL = 62;
  const padT = 30;
  const w = padL + kappas.length * cellW + 12;
  const h = padT + alphas.length * cellH + 16;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${w} ${h}`,
    class: "chart-svg",
    role: "img",
    "aria-label": title
  });

  kappas.forEach((k, col) => {
    const t = svgEl("text", {
      x: padL + col * cellW + cellW / 2, y: 18, "text-anchor": "middle",
      fill: "#B6C3BC", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
    });
    t.textContent = `κ=${k}`;
    svg.appendChild(t);
  });

  alphas.forEach((a, row) => {
    const lbl = svgEl("text", {
      x: padL - 8, y: padT + row * cellH + cellH / 2 + 4, "text-anchor": "end",
      fill: "#B6C3BC", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
    });
    lbl.textContent = `α=${a.toFixed(2)}`;
    svg.appendChild(lbl);

    kappas.forEach((k, col) => {
      const score = lookup.get(`${k}|${a}`);
      const isSelected = selected && selected.kappa === k && selected.alpha === a;
      const x = padL + col * cellW + 2;
      const y = padT + row * cellH + 2;

      if (score === undefined) {
        const empty = svgEl("rect", {
          x, y, width: cellW - 4, height: cellH - 4, rx: 4,
          fill: "#111C19", stroke: "#253630", "stroke-width": 1
        });
        svg.appendChild(empty);
        return;
      }

      const norm = -4 + ((score - minS) / span) * 10;
      const [r, g, b] = densityColor(norm);
      const rect = svgEl("rect", {
        x, y, width: cellW - 4, height: cellH - 4, rx: 4,
        fill: `rgb(${r} ${g} ${b})`,
        stroke: isSelected ? "#FFB76C" : "#253630",
        "stroke-width": isSelected ? 2.5 : 1,
        tabindex: "0",
        "aria-label": `κ=${k}, α=${a}: ${formatSigned(score, 3)} nats/olay`
      });
      const tip = `κ=${k}, α=${a} · Doğrulama IG: ${formatSigned(score, 4)} nats/olay${isSelected ? " (Seçili)" : ""}`;
      rect.addEventListener("pointerenter", () => showTooltip(tip, rect));
      rect.addEventListener("pointerleave", hideTooltip);
      rect.addEventListener("focus", () => showTooltip(tip, rect));
      rect.addEventListener("blur", hideTooltip);
      svg.appendChild(rect);

      const txt = svgEl("text", {
        x: x + (cellW - 4) / 2, y: y + (cellH - 4) / 2 + 4,
        "text-anchor": "middle",
        fill: ((r * 299 + g * 587 + b * 114) / 1000) > 135 ? "#102414" : "#F3F6EE",
        "font-size": 10, "font-weight": isSelected ? 700 : 500,
        "font-family": "IBM Plex Mono, Consolas, monospace",
        "pointer-events": "none"
      });
      txt.textContent = formatSigned(score, 2);
      svg.appendChild(txt);
    });
  });

  const table = createSortableTable({
    caption: title,
    initialSort: { key: "validation_ig", dir: "desc" },
    columns: [
      { key: "kappa", label: "κ", sortable: true, numeric: true },
      { key: "alpha", label: "α", sortable: true, numeric: true, render: (r) => r.alpha.toFixed(2) },
      { key: "validation_ig", label: "Doğrulama IG (nats/olay)", sortable: true, numeric: true, render: (r) => formatSigned(r.validation_ig, 4) }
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
