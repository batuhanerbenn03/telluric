import { createElement, formatInteger, formatUtc } from "../format.js";
import { TR } from "../i18n-tr.js";
import { createSourceBadge } from "../components/source-badge.js";
import { hideTooltip, showTooltip } from "../components/tooltip.js";
import { createSortableTable } from "../components/table.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const DAY_MS = 86_400_000;

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function buildDailyBuckets(events, generatedMs, days = 28) {
  if (!Number.isFinite(generatedMs)) return [];
  const buckets = [];
  for (let i = days - 1; i >= 0; i--) {
    const end = generatedMs - i * DAY_MS;
    const start = end - DAY_MS;
    buckets.push({
      index: days - 1 - i,
      start,
      end,
      label: formatUtc(start, true),
      count: 0
    });
  }
  for (const ev of events || []) {
    if (!ev || !Number.isFinite(ev.time_ms)) continue;
    const offset = generatedMs - ev.time_ms;
    if (offset < 0 || offset >= days * DAY_MS) continue;
    const idx = days - 1 - Math.floor(offset / DAY_MS);
    if (buckets[idx]) buckets[idx].count += 1;
  }
  return buckets;
}

export function createTimelineChart({
  events,
  generatedMs,
  selectedRange = null,
  onSelectRange,
  provenance
}) {
  const buckets = buildDailyBuckets(events, generatedMs, 28);
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  const w = 960;
  const h = 150;
  const padL = 36;
  const padR = 12;
  const padT = 14;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const barStep = buckets.length ? plotW / buckets.length : plotW;
  const barW = Math.max(4, barStep - 4);

  const svg = svgEl("svg", {
    viewBox: `0 0 ${w} ${h}`,
    class: "chart-svg",
    role: "img",
    "aria-label": "28 günlük UTC deprem sayısı zaman çizelgesi"
  });

  // Grid baseline
  svg.appendChild(svgEl("line", {
    x1: padL, y1: padT + plotH, x2: padL + plotW, y2: padT + plotH,
    stroke: "#354A41", "stroke-width": 1
  }));
  const maxLabel = svgEl("text", {
    x: padL - 6, y: padT + 6, "text-anchor": "end",
    fill: "#93A69D", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
  });
  maxLabel.textContent = String(maxCount);
  svg.appendChild(maxLabel);

  const zeroLabel = svgEl("text", {
    x: padL - 6, y: padT + plotH, "text-anchor": "end",
    fill: "#93A69D", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
  });
  zeroLabel.textContent = "0";
  svg.appendChild(zeroLabel);

  for (const b of buckets) {
    const bh = Math.max(b.count > 0 ? 3 : 0, (b.count / maxCount) * plotH);
    const x = padL + b.index * barStep + 2;
    const y = padT + plotH - bh;
    const isSelected = selectedRange &&
      selectedRange.start === b.start && selectedRange.end === b.end;
    const isMuted = selectedRange && !isSelected;

    const rect = svgEl("rect", {
      x, y: b.count > 0 ? y : padT + plotH - 1,
      width: barW, height: b.count > 0 ? bh : 1,
      rx: 2,
      tabindex: "0",
      role: "button",
      "aria-label": `${b.label}: ${b.count} kayıt`,
      class: `timeline-bar${isSelected ? " timeline-bar--selected" : ""}${isMuted ? " timeline-bar--muted" : ""}`
    });

    const tipText = `${b.label} (UTC) · ${formatInteger(b.count)} kayıt`;
    rect.addEventListener("pointerenter", () => showTooltip(tipText, rect));
    rect.addEventListener("pointerleave", hideTooltip);
    rect.addEventListener("focus", () => showTooltip(tipText, rect));
    rect.addEventListener("blur", hideTooltip);

    const toggle = () => {
      hideTooltip();
      if (!onSelectRange) return;
      if (isSelected) onSelectRange(null);
      else onSelectRange({ start: b.start, end: b.end, label: b.label });
    };
    rect.addEventListener("click", toggle);
    rect.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggle();
      }
    });

    svg.appendChild(rect);

    if (b.index % 7 === 0 || b.index === buckets.length - 1) {
      const t = svgEl("text", {
        x: x + barW / 2, y: h - 8, "text-anchor": "middle",
        fill: "#93A69D", "font-size": 10, "font-family": "IBM Plex Mono, Consolas, monospace"
      });
      t.textContent = b.label.slice(5);
      svg.appendChild(t);
    }
  }

  const resetBtn = selectedRange
    ? createElement("button", {
        type: "button",
        className: "btn btn-sm",
        textContent: TR.actions.resetFilter,
        onClick: () => onSelectRange && onSelectRange(null)
      })
    : null;

  const table = createSortableTable({
    caption: "28 günlük UTC deprem sayısı",
    columns: [
      { key: "label", label: "Tarih (UTC)", sortable: true },
      { key: "count", label: "Kayıt sayısı", sortable: true, numeric: true, render: (r) => formatInteger(r.count) }
    ],
    rows: buckets
  });

  return createElement("section", { className: "panel" }, [
    createElement("div", { className: "panel-header" }, [
      createElement("div", { className: "stack", style: "gap: 2px;" }, [
        createElement("span", { className: "panel-label", textContent: TR.observatory.timelineTitle }),
        createElement("p", { className: "section-subtitle", textContent: TR.observatory.timelineHint })
      ]),
      createElement("div", { className: "row" }, [
        selectedRange ? createElement("span", { className: "state-pill state-pill--experimental", textContent: `Filtre: ${selectedRange.label}` }) : null,
        resetBtn,
        createSourceBadge(provenance || { title: TR.observatory.timelineTitle, data_sources: ["SRC-01"], method_sources: ["SRC-09"] })
      ])
    ]),
    createElement("div", { className: "chart-box" }, [svg]),
    createElement("details", { className: "table-disclosure" }, [
      createElement("summary", { textContent: TR.actions.showTable }),
      table
    ])
  ]);
}
