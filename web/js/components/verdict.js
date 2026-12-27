import { createElement, createSvgIcon } from "../format.js";
import { experimentCsvUrl, experimentExportUrl } from "../api.js";
import { createSourceBadge } from "./source-badge.js";

/**
 * Flat editorial verdict band presenting a computed scientific outcome
 * in plain Turkish alongside its primary numeric value and direct exports.
 */
export function createVerdictBand({
  eyebrow = "",
  accentVar = "--accent",
  headline = "",
  subline = "",
  primaryValue = null,
  primaryLabel = "",
  primaryUnit = "",
  secondaryMetric = null,
  experimentId = null,
  provenance = null,
  loading = false
}) {
  const accentColor = accentVar ? `var(${accentVar})` : "var(--accent)";

  const mainChildren = [];
  if (eyebrow || provenance) {
    mainChildren.push(
      createElement("div", { className: "verdict-meta" }, [
        eyebrow ? createElement("span", { className: "verdict-eyebrow", textContent: eyebrow }) : null,
        provenance ? createSourceBadge({ title: eyebrow || headline, ...provenance }) : null
      ])
    );
  }

  mainChildren.push(
    createElement("p", {
      className: `verdict-headline${loading ? " verdict-headline--muted" : ""}`,
      textContent: headline
    })
  );

  if (subline) {
    mainChildren.push(
      createElement("p", { className: "verdict-subline", textContent: subline })
    );
  }

  const sideChildren = [];
  if (primaryValue !== null && primaryValue !== undefined && primaryValue !== "") {
    sideChildren.push(
      createElement("div", { className: "verdict-stat" }, [
        primaryLabel ? createElement("span", { className: "verdict-stat-label", textContent: primaryLabel }) : null,
        createElement("div", { className: "verdict-stat-value-row" }, [
          createElement("span", { className: "verdict-stat-value", textContent: String(primaryValue) }),
          primaryUnit ? createElement("span", { className: "verdict-stat-unit", textContent: primaryUnit }) : null
        ]),
        secondaryMetric
          ? createElement("span", { className: "verdict-stat-secondary", textContent: secondaryMetric })
          : null
      ])
    );
  }

  if (experimentId) {
    sideChildren.push(
      createElement("div", { className: "verdict-actions" }, [
        createElement("a", {
          href: experimentExportUrl(experimentId),
          className: "btn btn-sm",
          download: ""
        }, [createSvgIcon("download", "icon icon-sm"), "JSON"]),
        createElement("a", {
          href: experimentCsvUrl(experimentId),
          className: "btn btn-sm btn-ghost",
          download: ""
        }, [createSvgIcon("download", "icon icon-sm"), "CSV"])
      ])
    );
  }

  return createElement("section", {
    className: "verdict-band",
    style: `--verdict-accent: ${accentColor};`,
    "aria-label": eyebrow || "Somut sonuç özeti"
  }, [
    createElement("div", { className: "verdict-main" }, mainChildren),
    sideChildren.length ? createElement("div", { className: "verdict-side" }, sideChildren) : null
  ]);
}

/**
 * Hairline-divided single horizontal ledger strip replacing heavy 4-box KPI grids.
 */
export function createLedgerStrip(items = []) {
  return createElement("section", { className: "ledger-strip", "aria-label": "Özet ölçütler" },
    items.map((item) =>
      createElement("div", { className: "ledger-item" }, [
        createElement("div", { className: "ledger-label-row" }, [
          createElement("span", { className: "ledger-label", textContent: item.label }),
          item.provenance ? createSourceBadge({ title: item.label, ...item.provenance }) : null
        ]),
        createElement("span", {
          className: "ledger-value",
          textContent: item.value !== null && item.value !== undefined && item.value !== "" ? String(item.value) : "—"
        }),
        item.note ? createElement("span", { className: "ledger-note", textContent: item.note }) : null
      ])
    )
  );
}
