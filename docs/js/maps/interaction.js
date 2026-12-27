import { formatMagnitude, formatUtc } from "../format.js";
import { pickEvent } from "./event-layer.js";
import { hideTooltip, showTooltip } from "../components/tooltip.js";

export function attachMapInteraction(canvas, { getRenderedPoints, onSelect }) {
  const getCoords = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  };

  const onMove = (event) => {
    const { x, y } = getCoords(event);
    const hit = pickEvent(x, y, getRenderedPoints(), 10);
    if (hit) {
      canvas.style.cursor = "pointer";
      const label = `${hit.place || hit.id} · ${formatMagnitude(hit.mag, hit.mag_type)} · ${formatUtc(hit.time_ms, true)}`;
      showTooltip(label, { x: event.clientX, y: event.clientY });
    } else {
      canvas.style.cursor = "crosshair";
      hideTooltip();
    }
  };

  const onLeave = () => {
    hideTooltip();
  };

  const onClick = (event) => {
    const { x, y } = getCoords(event);
    const hit = pickEvent(x, y, getRenderedPoints(), 12);
    if (hit && typeof onSelect === "function") {
      onSelect(hit);
    }
  };

  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);

  return () => {
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("click", onClick);
    hideTooltip();
  };
}
