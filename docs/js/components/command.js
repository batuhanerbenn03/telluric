/**
 * TELLURIC — Ctrl+K / Cmd+K Quick Spotlight Command Palette
 */
import { createElement } from "../format.js";

const COMMANDS = [
  { label: "3B Hikâye (SİSMOGRAF)", hint: "#/story", href: "#/story" },
  { label: "Analiz Laboratuvarı (Gutenberg-Richter, Omori)", hint: "#/explore", href: "#/explore" },
  { label: "Gözlemevi (Ana Harita)", hint: "#/observatory", href: "#/observatory" },
  { label: "01 · STRATA (Deprem Gruplama)", hint: "#/strata", href: "#/strata" },
  { label: "02 · ORBIT (Model Testi)", hint: "#/orbit", href: "#/orbit" },
  { label: "03 · APERTURE (8 Sensör Planı)", hint: "#/aperture", href: "#/aperture" },
  { label: "Deneyler Arşivi", hint: "#/experiments", href: "#/experiments" },
  { label: "Kaynaklar (28/28)", hint: "#/sources", href: "#/sources" },
  { label: "Yöntemler & Formüller", hint: "#/methods", href: "#/methods" }
];

let backdrop = null;
let inputEl = null;
let listEl = null;

function renderList(query = "") {
  if (!listEl) return;
  const q = query.trim().toLowerCase();
  const filtered = q ? COMMANDS.filter((c) => c.label.toLowerCase().includes(q) || c.hint.includes(q)) : COMMANDS;
  listEl.replaceChildren(...filtered.map((cmd) =>
    createElement("button", {
      type: "button",
      className: "cmd-item",
      onClick: () => {
        location.hash = cmd.href;
        closeCommandPalette();
      }
    }, [
      createElement("span", { textContent: cmd.label }),
      createElement("span", { className: "muted mono", style: "font-size:0.76rem;", textContent: cmd.hint })
    ])
  ));
}

export function openCommandPalette() {
  if (!backdrop) {
    inputEl = createElement("input", {
      type: "text",
      className: "cmd-input",
      placeholder: "Nereye gitmek istersin? (örn: oyun, 3b, strata, kaynak)…"
    });
    listEl = createElement("div", { className: "cmd-list" });
    inputEl.addEventListener("input", () => renderList(inputEl.value));
    const box = createElement("div", { className: "cmd-box" }, [inputEl, listEl]);
    backdrop = createElement("div", { className: "cmd-backdrop", hidden: true }, [box]);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeCommandPalette(); });
    document.body.appendChild(backdrop);
  }
  inputEl.value = "";
  renderList("");
  backdrop.hidden = false;
  requestAnimationFrame(() => inputEl.focus());
}

export function closeCommandPalette() {
  if (backdrop) backdrop.hidden = true;
}

export function initCommandPalette() {
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (backdrop && !backdrop.hidden) closeCommandPalette();
      else openCommandPalette();
    } else if (e.key === "Escape" && backdrop && !backdrop.hidden) {
      closeCommandPalette();
    }
  });
}
