import { createElement } from "../format.js";
import { TR } from "../i18n-tr.js";
import { openInspector } from "./inspector.js";

function collectSourceIds(provenance) {
  if (!provenance) return [];
  if (Array.isArray(provenance)) return [...new Set(provenance.filter(Boolean))];
  const ids = [];
  if (Array.isArray(provenance.source_ids)) ids.push(...provenance.source_ids);
  if (Array.isArray(provenance.data_sources)) ids.push(...provenance.data_sources);
  if (Array.isArray(provenance.method_sources)) ids.push(...provenance.method_sources);
  return [...new Set(ids.filter(Boolean))];
}

function formatBadgeText(ids) {
  if (!ids.length) return "[SRC-?]";
  if (ids.length === 1) return `[${ids[0]}]`;
  if (ids.length === 2) return `[${ids[0]} · ${ids[1]}]`;
  return `[${ids[0]} +${ids.length - 1}]`;
}

export function createSourceBadge(provenance) {
  const ids = collectSourceIds(provenance);
  const text = formatBadgeText(ids);
  const btn = createElement("button", {
    type: "button",
    className: "source-badge",
    "aria-label": `${TR.actions.inspectSource}: ${ids.join(", ")}`,
    title: `${TR.actions.inspectSource} (${ids.join(", ")})`,
    textContent: text,
    onClick: (event) => {
      event.stopPropagation();
      const normalized = Array.isArray(provenance)
        ? { title: "Kaynak ve Doğrulama", data_sources: ids, method_sources: [], source_ids: ids }
        : { ...provenance, source_ids: ids };
      openInspector(normalized, btn);
    }
  });
  return btn;
}
