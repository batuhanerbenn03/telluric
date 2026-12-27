import { createElement } from "../format.js";
import { TR } from "../i18n-tr.js";
import { createSourceBadge } from "./source-badge.js";

export function createMetric({
  label,
  value,
  unit = "",
  description = "",
  provenance = null,
  smallValue = false
}) {
  const hasValue = value !== null && value !== undefined && value !== "";
  const displayValue = hasValue ? String(value) : TR.common.missingValue;

  return createElement("article", { className: "kpi-card" }, [
    createElement("div", { className: "kpi-header" }, [
      createElement("span", { className: "kpi-label", textContent: label }),
      provenance ? createSourceBadge({ title: label, ...provenance }) : null
    ]),
    createElement("div", { className: "kpi-value-row" }, [
      createElement("span", {
        className: `kpi-value${smallValue ? " kpi-value--sm" : ""}`,
        textContent: displayValue
      }),
      unit && hasValue ? createElement("span", { className: "kpi-unit", textContent: unit }) : null
    ]),
    description
      ? createElement("p", { className: "kpi-description", textContent: description })
      : null
  ]);
}
