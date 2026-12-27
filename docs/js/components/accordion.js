import { createElement } from "../format.js";

function createChevronSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("class", "acc-chevron");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M4 6.25L8 10.25L12 6.25");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");

  svg.appendChild(path);
  return svg;
}

function appendContent(container, content) {
  if (content === null || content === undefined || content === false) return;
  const list = Array.isArray(content) ? content : [content];
  for (const item of list) {
    if (item === null || item === undefined || item === false) continue;
    if (item instanceof Node) {
      container.appendChild(item);
    } else {
      container.appendChild(document.createTextNode(String(item)));
    }
  }
}

export function createAccordion({
  title,
  subtitle = null,
  meta = null,
  content = null,
  open = false
} = {}) {
  const textBlock = createElement("span", { className: "acc-summary-text" }, [
    createElement("span", { className: "acc-title", textContent: title || "" }),
    subtitle
      ? createElement("span", { className: "acc-subtitle", textContent: subtitle })
      : null
  ]);

  let metaEl = null;
  if (meta !== null && meta !== undefined && meta !== false) {
    metaEl = meta instanceof Node
      ? createElement("span", { className: "acc-meta" }, [meta])
      : createElement("span", { className: "acc-meta", textContent: String(meta) });
  }

  const sideBlock = createElement("span", { className: "acc-summary-side" }, [
    metaEl,
    createChevronSvg()
  ]);

  const summary = createElement("summary", { className: "acc-summary" }, [
    textBlock,
    sideBlock
  ]);

  const body = createElement("div", { className: "acc-body" });
  appendContent(body, content);

  const details = createElement("details", { className: "acc-item" }, [
    summary,
    body
  ]);

  if (open) {
    details.open = true;
  }

  return details;
}

export function createAccordionGroup(items = [], { ariaLabel = null } = {}) {
  const groupAttrs = { className: "acc-group" };
  if (ariaLabel) {
    groupAttrs.role = "region";
    groupAttrs["aria-label"] = ariaLabel;
  }

  const group = createElement("div", groupAttrs);
  for (const item of items) {
    if (!item) continue;
    if (item instanceof Node) {
      group.appendChild(item);
    } else {
      group.appendChild(createAccordion(item));
    }
  }
  return group;
}
