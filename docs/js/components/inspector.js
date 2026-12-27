import {
  announce,
  createElement,
  createSvgIcon,
  formatBytes,
  formatInteger,
  formatUtc,
  renderStatePill,
  safeHttpsUrl
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { getState, setState } from "../store.js";
import { experimentExportUrl } from "../api.js";

let previousFocus = null;
let keydownHandler = null;
let activeTab = "data";
let currentProvenance = null;

function isLocalDataSource(record) {
  return Boolean(record && record.local_path) ||
    ["SRC-01", "SRC-02", "SRC-03", "SRC-04"].includes(record?.source_id);
}

function getFocusable(container) {
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null);
}

function setAppInert(inert) {
  const app = document.getElementById("app");
  if (!app) return;
  if (inert) {
    app.setAttribute("inert", "");
    app.setAttribute("aria-hidden", "true");
  } else {
    app.removeAttribute("inert");
    app.removeAttribute("aria-hidden");
  }
}

export function renderSourceRecord(record) {
  if (!record) {
    return createElement("div", { className: "source-record-card" }, [
      createElement("p", { className: "muted", textContent: TR.inspector.noSourceRecord })
    ]);
  }

  const localData = isLocalDataSource(record);
  const storageLabel = localData ? TR.common.localFile : TR.common.referenceSummary;
  const httpStatus = record.http_status;
  const statusKey = record.status === "verified" && httpStatus === 200
    ? "verified"
    : record.status === "cached" && httpStatus === 200
      ? "cached"
      : record.status === "failed"
        ? "failed"
        : "pending";

  const httpText = httpStatus !== null && httpStatus !== undefined
    ? `${httpStatus}${httpStatus === 200 ? " OK" : ""}`
    : TR.common.missingValue;

  const httpColorClass = statusKey === "verified" || statusKey === "cached"
    ? "state-pill--verified"
    : statusKey === "failed"
      ? "state-pill--error"
      : "state-pill--pending";

  const safeUrl = safeHttpsUrl(record.exact_url_or_api_query);
  const sha = record.sha256 || null;

  const copyBtn = createElement("button", {
    type: "button",
    className: "btn btn-sm",
    disabled: !sha,
    onClick: async () => {
      if (!sha) return;
      try {
        await navigator.clipboard.writeText(sha);
        announce(TR.actions.copied);
        copyBtn.textContent = "Kopyalandı";
        setTimeout(() => { copyBtn.textContent = TR.actions.copy; }, 1600);
      } catch {
        announce(TR.actions.copyFailed);
      }
    }
  }, [createSvgIcon("copy", "icon icon-sm"), TR.actions.copy]);

  const card = createElement("article", { className: "source-record-card" }, [
    createElement("div", { className: "row-between" }, [
      createElement("span", { className: "mono eyebrow", textContent: record.source_id || "SRC" }),
      renderStatePill(statusKey)
    ]),
    createElement("div", {}, [
      createElement("h3", { className: "panel-title", textContent: record.title || record.source_id }),
      createElement("p", { className: "section-subtitle", textContent: storageLabel })
    ]),
    createElement("dl", { className: "kv-list" }, [
      createElement("dt", { textContent: "Yayıncı" }),
      createElement("dd", { textContent: record.publisher || TR.common.missingValue }),
      createElement("dt", { textContent: "Biçim" }),
      createElement("dd", { className: "mono", textContent: (record.response_format || "—").toUpperCase() }),
      createElement("dt", { textContent: "Lisans" }),
      createElement("dd", { textContent: record.license || TR.common.missingValue }),
      createElement("dt", { textContent: "HTTP" }),
      createElement("dd", {}, [
        createElement("span", { className: `state-pill ${httpColorClass}`, textContent: httpText })
      ]),
      createElement("dt", { textContent: "Alınma zamanı" }),
      createElement("dd", { className: "mono", textContent: formatUtc(record.retrieved_utc) }),
      createElement("dt", { textContent: "Son kontrol" }),
      createElement("dd", { className: "mono", textContent: formatUtc(record.checked_utc) }),
      createElement("dt", { textContent: "Boyut" }),
      createElement("dd", { className: "mono", textContent: formatBytes(record.bytes) }),
      createElement("dt", { textContent: "Kayıt sayısı" }),
      createElement("dd", {
        className: "mono",
        textContent: record.record_count !== null && record.record_count !== undefined
          ? formatInteger(record.record_count)
          : TR.common.missingValue
      }),
      createElement("dt", { textContent: "Saklama yolu" }),
      createElement("dd", {
        className: "mono wrap-anywhere",
        textContent: record.local_path || record.evidence_path || TR.common.missingValue
      })
    ]),
    record.exact_scientific_or_factual_claim
      ? createElement("p", { className: "section-subtitle", textContent: record.exact_scientific_or_factual_claim })
      : null,
    createElement("div", { className: "stack", style: "gap: 8px;" }, [
      createElement("div", { className: "row-between" }, [
        createElement("span", { className: "mini-item-label", textContent: "SHA-256" }),
        copyBtn
      ]),
      createElement("div", {
        className: "hash-box",
        textContent: sha || TR.common.missingValue
      })
    ]),
    record.error
      ? createElement("div", { className: "notice notice--error" }, [
          createSvgIcon("warning", "icon"),
          createElement("span", { textContent: record.error })
        ])
      : null,
    safeUrl
      ? createElement("a", {
          href: safeUrl,
          target: "_blank",
          rel: "noopener noreferrer",
          className: "btn btn-sm"
        }, [createSvgIcon("external", "icon icon-sm"), TR.actions.openPrimary])
      : null
  ]);

  return card;
}

function renderTabBody(provenance, tab) {
  const { sourcesMap } = getState();
  const dataIds = Array.isArray(provenance.data_sources) ? provenance.data_sources : [];
  const methodIds = Array.isArray(provenance.method_sources) ? provenance.method_sources : [];
  const allIds = [...new Set([...(provenance.source_ids || []), ...dataIds, ...methodIds])];

  const container = createElement("div", { className: "stack" });

  if (tab === "data") {
    const idsToShow = dataIds.length ? dataIds : allIds;
    if (!idsToShow.length) {
      container.appendChild(createElement("p", { className: "muted", textContent: TR.inspector.noSourceRecord }));
      return container;
    }
    for (const id of idsToShow) {
      container.appendChild(renderSourceRecord(sourcesMap[id] || { source_id: id, status: "pending" }));
    }
    return container;
  }

  if (tab === "method") {
    container.appendChild(createElement("div", { className: "source-record-card" }, [
      createElement("span", { className: "mini-item-label", textContent: TR.inspector.methodHeading }),
      createElement("p", {
        className: "mono",
        textContent: provenance.formula_text || provenance.method_id || "Doğrulanmış TELLURIC yöntem zinciri"
      }),
      provenance.description
        ? createElement("p", { className: "section-subtitle", textContent: provenance.description })
        : null,
      provenance.parameters && Object.keys(provenance.parameters).length
        ? createElement("div", { className: "stack", style: "gap: 8px; margin-top: 8px;" }, [
            createElement("span", { className: "mini-item-label", textContent: TR.inspector.paramsHeading }),
            createElement("dl", { className: "kv-list" },
              Object.entries(provenance.parameters).flatMap(([k, v]) => [
                createElement("dt", { textContent: k }),
                createElement("dd", { className: "mono", textContent: typeof v === "object" ? JSON.stringify(v) : String(v) })
              ])
            )
          ])
        : null
    ]));

    const refIds = methodIds.length ? methodIds : allIds;
    for (const id of refIds) {
      container.appendChild(renderSourceRecord(sourcesMap[id] || { source_id: id, status: "pending" }));
    }
    return container;
  }

  // verification tab
  const verificationIds = allIds;
  if (!verificationIds.length) {
    container.appendChild(createElement("p", { className: "muted", textContent: TR.inspector.noSourceRecord }));
    return container;
  }
  for (const id of verificationIds) {
    const rec = sourcesMap[id];
    const assertions = Array.isArray(rec?.assertions) ? rec.assertions : [];
    container.appendChild(createElement("div", { className: "source-record-card" }, [
      createElement("div", { className: "row-between" }, [
        createElement("span", { className: "mono eyebrow", textContent: id }),
        renderStatePill(rec?.status === "verified" ? "verified" : rec?.status === "cached" ? "cached" : rec?.status === "failed" ? "failed" : "pending")
      ]),
      createElement("p", { className: "section-subtitle", textContent: rec?.verification_method || TR.common.missingValue }),
      assertions.length
        ? createElement("ul", { className: "assertion-list" },
            assertions.map((a) =>
              createElement("li", { className: "assertion-item" }, [
                createElement("span", { textContent: a.name }),
                renderStatePill(a.passed ? "verified" : "failed", a.passed ? "Geçti" : "Başarısız")
              ])
            )
          )
        : createElement("p", { className: "muted", textContent: "Henüz doğrulama iddiası kaydedilmemiş." })
    ]));
  }
  return container;
}

function renderDrawer() {
  const root = document.getElementById("inspector-root");
  if (!root || !currentProvenance) return;

  const provenance = currentProvenance;
  const tabDefs = [
    { id: "data", label: TR.inspector.tabs.data },
    { id: "method", label: TR.inspector.tabs.method },
    { id: "verification", label: TR.inspector.tabs.verification }
  ];

  const closeBtn = createElement("button", {
    type: "button",
    className: "btn btn-icon btn-ghost",
    "aria-label": TR.actions.close,
    onClick: () => closeInspector()
  }, [createSvgIcon("close", "icon")]);

  const tabBar = createElement("div", { className: "inspector-tabs", role: "tablist" },
    tabDefs.map((t) =>
      createElement("button", {
        type: "button",
        role: "tab",
        className: "inspector-tab",
        "aria-selected": String(activeTab === t.id),
        textContent: t.label,
        onClick: () => {
          activeTab = t.id;
          renderDrawer();
        }
      })
    )
  );

  const footerItems = [];
  if (provenance.experiment_id) {
    footerItems.push(
      createElement("a", {
        href: experimentExportUrl(provenance.experiment_id),
        className: "btn btn-sm btn-primary",
        download: ""
      }, [createSvgIcon("download", "icon icon-sm"), TR.actions.downloadExperiment])
    );
  }
  footerItems.push(
    createElement("button", {
      type: "button",
      className: "btn btn-sm",
      textContent: TR.actions.close,
      onClick: () => closeInspector()
    })
  );

  const drawer = createElement("aside", {
    className: "inspector-drawer",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "inspector-heading"
  }, [
    createElement("div", { className: "inspector-header" }, [
      createElement("div", { className: "stack", style: "gap: 4px;" }, [
        createElement("span", { id: "inspector-heading", className: "inspector-title", textContent: TR.inspector.title }),
        createElement("div", { className: "row", style: "gap: 8px;" }, [
          createElement("strong", { textContent: provenance.title || "Analitik öğe" }),
          renderStatePill(provenance.state || "derived")
        ])
      ]),
      closeBtn
    ]),
    tabBar,
    createElement("div", { className: "inspector-body" }, [
      renderTabBody(provenance, activeTab)
    ]),
    createElement("div", { className: "inspector-footer" }, footerItems)
  ]);

  const backdrop = createElement("div", {
    className: "inspector-backdrop",
    onClick: (e) => {
      if (e.target === backdrop) closeInspector();
    }
  }, [drawer]);

  root.replaceChildren(backdrop);

  const focusables = getFocusable(drawer);
  if (focusables.length) {
    focusables[0].focus({ preventScroll: true });
  }
}

export function openInspector(provenance, trigger = null) {
  if (!getState().inspector.open) {
    previousFocus = trigger || document.activeElement;
  }
  currentProvenance = provenance || {};
  activeTab = "data";
  setState({ inspector: { open: true, provenance: currentProvenance, tab: activeTab } });
  setAppInert(true);
  renderDrawer();

  if (keydownHandler) {
    document.removeEventListener("keydown", keydownHandler);
  }
  keydownHandler = (event) => {
    const root = document.getElementById("inspector-root");
    const drawer = root?.querySelector(".inspector-drawer");
    if (!drawer) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeInspector();
      return;
    }

    if (event.key === "Tab") {
      const focusables = getFocusable(drawer);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener("keydown", keydownHandler);
}

export function closeInspector() {
  const root = document.getElementById("inspector-root");
  if (root) root.replaceChildren();
  currentProvenance = null;
  setAppInert(false);
  if (keydownHandler) {
    document.removeEventListener("keydown", keydownHandler);
    keydownHandler = null;
  }
  setState({ inspector: { open: false, provenance: null, tab: "data" } });
  if (previousFocus && typeof previousFocus.focus === "function") {
    previousFocus.focus({ preventScroll: true });
  }
  previousFocus = null;
}
