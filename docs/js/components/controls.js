import { createElement } from "../format.js";
import { TR } from "../i18n-tr.js";

export function createRangeControl({
  id,
  label,
  min,
  max,
  step = 1,
  value,
  unit = "",
  hint = null,
  onChange
}) {
  const readout = createElement("span", {
    className: "control-value",
    textContent: unit ? `${value} ${unit}` : String(value)
  });

  const range = createElement("input", {
    id,
    type: "range",
    min,
    max,
    step,
    value
  });

  const num = createElement("input", {
    type: "number",
    className: "input-num",
    "aria-label": label,
    min,
    max,
    step,
    value
  });

  const sync = (raw) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(min, Math.min(max, parsed));
    range.value = String(clamped);
    num.value = String(clamped);
    readout.textContent = unit ? `${clamped} ${unit}` : String(clamped);
    if (onChange) onChange(clamped);
  };

  range.addEventListener("input", () => sync(range.value));
  num.addEventListener("change", () => sync(num.value));

  return createElement("div", { className: "control-group" }, [
    createElement("div", { className: "control-label-row" }, [
      createElement("label", { className: "control-label", htmlFor: id, textContent: label }),
      readout
    ]),
    hint ? createElement("p", { className: "ctrl-hint", textContent: hint }) : null,
    createElement("div", { className: "range-row" }, [range, num])
  ]);
}

export function createSegmentedControl({ label, options, value, hint = null, onChange }) {
  const buttons = [];
  const group = createElement("div", { className: "segmented", role: "group", "aria-label": label });

  for (const opt of options) {
    const btn = createElement("button", {
      type: "button",
      "aria-pressed": String(opt.value === value),
      textContent: opt.label,
      onClick: () => {
        for (const b of buttons) {
          b.setAttribute("aria-pressed", String(b === btn));
        }
        if (onChange) onChange(opt.value);
      }
    });
    buttons.push(btn);
    group.appendChild(btn);
  }

  return createElement("div", { className: "control-group" }, [
    label ? createElement("span", { className: "control-label", textContent: label }) : null,
    hint ? createElement("p", { className: "ctrl-hint", textContent: hint }) : null,
    group
  ]);
}

export function createRadioGroup({ name, label, options, value, hint = null, onChange }) {
  return createElement("fieldset", {
    className: "control-group",
    style: "border:0; padding:0; margin:0;"
  }, [
    createElement("legend", { className: "control-label", style: "margin-bottom:4px;", textContent: label }),
    hint ? createElement("p", { className: "ctrl-hint", style: "margin-bottom:6px;", textContent: hint }) : null,
    createElement("div", { className: "radio-group" },
      options.map((opt) => {
        const input = createElement("input", {
          type: "radio",
          name,
          value: opt.value,
          checked: opt.value === value,
          onChange: () => {
            if (onChange) onChange(opt.value);
          }
        });
        return createElement("label", { className: "radio-option" }, [
          input,
          createElement("span", { textContent: opt.label })
        ]);
      })
    )
  ]);
}

export function createToggleRow({ label, pressed, hint = null, onChange }) {
  const btn = createElement("button", {
    type: "button",
    className: "toggle-btn",
    "aria-pressed": String(Boolean(pressed)),
    textContent: pressed ? TR.common.on : TR.common.off,
    onClick: () => {
      const next = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(next));
      btn.textContent = next ? TR.common.on : TR.common.off;
      if (onChange) onChange(next);
    }
  });

  return createElement("div", { className: "toggle-row" }, [
    createElement("div", { className: "toggle-copy" }, [
      createElement("span", { className: "control-label", textContent: label }),
      hint ? createElement("p", { className: "ctrl-hint", textContent: hint }) : null
    ]),
    btn
  ]);
}
