import { createElement, createSvgIcon, renderStatePill } from "../format.js";
import { TR } from "../i18n-tr.js";

function createBrandMark() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  svg.setAttribute("fill", "none");
  svg.setAttribute("class", "brand-mark");
  svg.setAttribute("aria-hidden", "true");

  const c1 = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  c1.setAttribute("cx", "20");
  c1.setAttribute("cy", "20");
  c1.setAttribute("r", "15");
  c1.setAttribute("stroke", "currentColor");
  c1.setAttribute("stroke-width", "1.5");

  const e1 = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
  e1.setAttribute("cx", "20");
  e1.setAttribute("cy", "20");
  e1.setAttribute("rx", "7");
  e1.setAttribute("ry", "15");
  e1.setAttribute("transform", "rotate(-28 20 20)");
  e1.setAttribute("stroke", "currentColor");
  e1.setAttribute("stroke-width", "1.2");

  const p1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p1.setAttribute("d", "M3 20H13L17 14L22 27L26 20H37");
  p1.setAttribute("stroke", "currentColor");
  p1.setAttribute("stroke-width", "1.7");
  p1.setAttribute("stroke-linejoin", "round");

  const c2 = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  c2.setAttribute("cx", "31");
  c2.setAttribute("cy", "10");
  c2.setAttribute("r", "2.5");
  c2.setAttribute("fill", "currentColor");

  svg.append(c1, e1, p1, c2);
  return svg;
}

const PRIMARY_NAV = [
  { route: "observatory", icon: "observatory" },
  { route: "story", icon: "orbit" },
  { route: "explore", icon: "aperture" }
];

const SECONDARY_NAV = [
  { route: "strata", icon: "strata" },
  { route: "orbit", icon: "orbit" },
  { route: "aperture", icon: "aperture" },
  { route: "experiments", icon: "experiments" },
  { route: "sources", icon: "sources" },
  { route: "methods", icon: "methods" }
];

function createTutorialIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("class", "icon icon-sm");
  svg.setAttribute("aria-hidden", "true");

  const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  c.setAttribute("cx", "8");
  c.setAttribute("cy", "8");
  c.setAttribute("r", "6.25");
  c.setAttribute("stroke", "currentColor");
  c.setAttribute("stroke-width", "1.4");

  const q = document.createElementNS("http://www.w3.org/2000/svg", "path");
  q.setAttribute("d", "M6.15 6.1C6.45 5.15 7.2 4.65 8.1 4.65C9.2 4.65 9.95 5.25 9.95 6.15C9.95 6.95 9.4 7.35 8.7 7.75C8.2 8.05 7.95 8.35 7.95 8.95V9.2");
  q.setAttribute("stroke", "currentColor");
  q.setAttribute("stroke-width", "1.35");
  q.setAttribute("stroke-linecap", "round");

  const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  dot.setAttribute("cx", "8");
  dot.setAttribute("cy", "11.35");
  dot.setAttribute("r", "0.8");
  dot.setAttribute("fill", "currentColor");

  svg.append(c, q, dot);
  return svg;
}

function buildNavItem(item) {
  const def = TR.nav[item.route];
  const link = createElement("a", {
    href: `#/${item.route}`,
    className: "nav-link",
    dataset: { route: item.route },
    title: def.code ? `${def.code} ${def.label}` : def.label
  }, [
    createSvgIcon(item.icon, "icon"),
    createElement("span", { className: "nav-text" }, [
      createElement("span", { className: "nav-label" }, [
        def.code ? createElement("span", { className: "nav-code", textContent: `${def.code} ` }) : null,
        def.label
      ]),
      def.hint ? createElement("span", { className: "nav-hint", textContent: def.hint }) : null
    ])
  ]);
  return createElement("li", {}, [link]);
}

export function createShell({ onRefresh, onOpenTutorial } = {}) {
  const statusContainer = createElement("div", { className: "header-status" });

  const tutorialBtn = createElement("button", {
    type: "button",
    className: "btn btn-sm btn-ghost",
    onClick: () => onOpenTutorial && onOpenTutorial()
  }, [createTutorialIcon(), TR.actions.tutorial]);

  const refreshBtn = createElement("button", {
    type: "button",
    className: "btn btn-sm",
    onClick: () => onRefresh && onRefresh()
  }, [createSvgIcon("refresh", "icon icon-sm"), TR.actions.refresh]);

  const mode2dBtn = createElement("a", {
    href: "#/observatory",
    className: "mode-switch-btn",
    textContent: "2B Lab"
  });
  const mode3dBtn = createElement("a", {
    href: "#/story",
    className: "mode-switch-btn",
    textContent: "3B Hikâye"
  });
  const modeSwitch = createElement("div", {
    className: "mode-switch",
    role: "group",
    "aria-label": "Görünüm modu"
  }, [mode2dBtn, mode3dBtn]);

  const header = createElement("header", { className: "app-header" }, [
    createElement("a", { href: "#/observatory", className: "brand-link" }, [
      createBrandMark(),
      createElement("span", { className: "brand-wordmark", textContent: TR.brand.name })
    ]),
    createElement("div", { className: "header-meta" }, [
      createElement("span", { textContent: TR.brand.headerMeta }),
      statusContainer
    ]),
    createElement("div", { className: "header-actions" }, [
      modeSwitch,
      tutorialBtn,
      createElement("a", {
        href: "#/sources",
        className: "btn btn-sm btn-ghost",
        textContent: TR.nav.sources.label
      }),
      refreshBtn
    ])
  ]);

  const navList = createElement("ul", { className: "nav-list" }, [
    ...PRIMARY_NAV.map(buildNavItem),
    createElement("li", { className: "nav-divider", role: "separator" }),
    ...SECONDARY_NAV.map(buildNavItem)
  ]);

  const rail = createElement("nav", {
    className: "nav-rail",
    "aria-label": "Ana gezinme"
  }, [
    navList,
    createElement("div", { className: "nav-footer" }, [
      createElement("span", { className: "mono", textContent: TR.brand.version }),
      createElement("span", { textContent: "Yalnızca yerel çalışma" })
    ])
  ]);

  const main = createElement("main", {
    id: "main-content",
    className: "app-main",
    tabindex: "-1"
  });

  const root = createElement("div", { className: "app-shell" }, [
    header,
    rail,
    main
  ]);

  return { root, main, rail, statusContainer, refreshBtn, mode2dBtn, mode3dBtn };
}

export function updateShellStatus(shell, state) {
  const isStory = state.route === "story";
  shell.mode2dBtn?.classList.toggle("is-active", !isStory);
  shell.mode3dBtn?.classList.toggle("is-active", isStory);

  const links = shell.rail.querySelectorAll(".nav-link");
  for (const link of links) {
    if (link.dataset.route === state.route) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  let statusKey = "pending";
  let statusText = "Doğrulama bekleniyor";
  const src01 = state.sourcesMap?.["SRC-01"];
  if (state.catalogStatus === "loading") {
    statusKey = "pending";
    statusText = "Yükleniyor…";
  } else if (state.catalogStatus === "error") {
    statusKey = "failed";
    statusText = "Veri alınamadı";
  } else if (src01?.status === "verified") {
    statusKey = "verified";
    statusText = "Doğrulanmış kayıt";
  } else if (src01?.status === "cached") {
    statusKey = "cached";
    statusText = "Kayıtlı veri";
  }
  shell.statusContainer.replaceChildren(renderStatePill(statusKey, statusText));

  shell.refreshBtn.disabled = state.refreshStatus === "running";
  shell.refreshBtn.lastChild.textContent = state.refreshStatus === "running"
    ? TR.actions.refreshing
    : TR.actions.refresh;
}
