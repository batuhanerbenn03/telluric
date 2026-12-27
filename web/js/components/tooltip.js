function getRoot() {
  return document.getElementById("tooltip-root");
}

export function showTooltip(content, anchorOrCoords) {
  const el = getRoot();
  if (!el) return;
  el.textContent = typeof content === "string" ? content : "";
  if (content instanceof Node) {
    el.replaceChildren(content);
  }
  el.hidden = false;

  const rect = anchorOrCoords instanceof Element
    ? anchorOrCoords.getBoundingClientRect()
    : {
        left: anchorOrCoords?.x ?? 0,
        top: anchorOrCoords?.y ?? 0,
        right: anchorOrCoords?.x ?? 0,
        bottom: anchorOrCoords?.y ?? 0,
        width: 0,
        height: 0
      };

  const tipRect = el.getBoundingClientRect();
  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  let top = rect.top - tipRect.height - 10;

  left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, left));
  if (top < 8) {
    top = Math.min(window.innerHeight - tipRect.height - 8, rect.bottom + 10);
  }

  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
}

export function hideTooltip() {
  const el = getRoot();
  if (!el) return;
  el.hidden = true;
  el.textContent = "";
}
