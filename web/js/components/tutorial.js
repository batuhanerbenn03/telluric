import { announce, createElement } from "../format.js";
import { TR } from "../i18n-tr.js";

const STORAGE_KEY = "telluric_tutorial_done";

const STEP_ROUTES = [
  "#/observatory",
  "#/strata",
  "#/orbit",
  "#/aperture",
  "#/sources"
];

let promptEl = null;
let cardEl = null;
let currentStep = 0;
let isMinimized = false;
let dragPos = null; // { left, top } in px when user drags the card
let keyHandler = null;
let dragCleanup = null;

function readDoneFlag() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeDoneFlag() {
  try {
    window.localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    // Depolama erişilemezse sessizce geç
  }
}

function createCloseSvg() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("fill", "none");
  svg.setAttribute("class", "icon icon-sm");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M4 4L12 12M12 4L4 12");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linecap", "round");

  svg.appendChild(path);
  return svg;
}

function removePrompt() {
  if (promptEl && promptEl.parentNode) {
    promptEl.parentNode.removeChild(promptEl);
  }
  promptEl = null;
}

function teardownKeyHandler() {
  if (keyHandler) {
    document.removeEventListener("keydown", keyHandler);
    keyHandler = null;
  }
}

function teardownDrag() {
  if (dragCleanup) {
    dragCleanup();
    dragCleanup = null;
  }
}

function applyDragPosition(el) {
  if (!dragPos || !el) return;
  const maxLeft = Math.max(8, window.innerWidth - el.offsetWidth - 8);
  const maxTop = Math.max(8, window.innerHeight - el.offsetHeight - 8);
  const clampedLeft = Math.max(8, Math.min(maxLeft, dragPos.left));
  const clampedTop = Math.max(8, Math.min(maxTop, dragPos.top));
  dragPos = { left: clampedLeft, top: clampedTop };
  el.style.left = `${clampedLeft}px`;
  el.style.top = `${clampedTop}px`;
  el.style.right = "auto";
  el.style.bottom = "auto";
}

function attachDrag(handleEl, targetEl) {
  teardownDrag();
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  const onPointerDown = (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    const rect = targetEl.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    handleEl.setPointerCapture?.(e.pointerId);
    e.preventDefault();
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    dragPos = {
      left: e.clientX - offsetX,
      top: e.clientY - offsetY
    };
    applyDragPosition(targetEl);
  };

  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    handleEl.releasePointerCapture?.(e.pointerId);
  };

  handleEl.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  dragCleanup = () => {
    handleEl.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
  };
}

function closeTutorial({ markDone = true } = {}) {
  teardownKeyHandler();
  teardownDrag();
  if (cardEl && cardEl.parentNode) {
    cardEl.parentNode.removeChild(cardEl);
  }
  cardEl = null;
  if (markDone) {
    writeDoneFlag();
  }
}

function navigateToStep(index) {
  const targetHash = STEP_ROUTES[index];
  if (!targetHash) return;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
}

function getSteps() {
  return TR.tutorial.steps;
}

function renderTutorialCard() {
  const steps = getSteps();
  const step = steps[currentStep];
  if (!step) return;

  const isFirst = currentStep === 0;
  const isLast = currentStep === steps.length - 1;

  const dots = createElement("div", {
    className: "tutorial-dots",
    role: "tablist",
    "aria-label": "Rehber adımları"
  }, steps.map((s, idx) => createElement("button", {
    type: "button",
    className: `tutorial-dot${idx === currentStep ? " is-active" : ""}${idx < currentStep ? " is-done" : ""}`,
    "aria-label": `Adım ${idx + 1}: ${s.label}`,
    "aria-current": idx === currentStep ? "step" : null,
    onClick: () => goToStep(idx)
  })));

  const bullets = createElement("ul", { className: "tutorial-bullets" },
    step.bullets.map((text) => createElement("li", { textContent: text }))
  );

  const analogyBox = createElement("div", { className: "tutorial-analogy" }, [
    createElement("span", {
      className: "tutorial-analogy-label",
      textContent: TR.tutorial.analogyLabel
    }),
    createElement("p", {
      className: "tutorial-analogy-text",
      textContent: step.analogy
    })
  ]);

  const minimizeBtn = createElement("button", {
    type: "button",
    className: "btn btn-ghost btn-sm tutorial-close",
    "aria-label": isMinimized ? "Rehberi genişlet" : "Rehberi küçült",
    title: isMinimized ? "Genişlet" : "Küçült",
    textContent: isMinimized ? "Genişlet" : "Küçült",
    onClick: () => {
      isMinimized = !isMinimized;
      renderTutorialCard();
    }
  });

  const closeBtn = createElement("button", {
    type: "button",
    className: "btn btn-ghost btn-sm tutorial-close",
    "aria-label": TR.tutorial.close,
    title: TR.tutorial.close,
    onClick: () => {
      closeTutorial({ markDone: true });
      announce("Rehber kapatıldı.");
    }
  }, [createCloseSvg()]);

  const skipBtn = createElement("button", {
    type: "button",
    className: "btn btn-ghost btn-sm",
    textContent: TR.tutorial.skip,
    onClick: () => {
      closeTutorial({ markDone: true });
      announce("Rehber atlandı.");
    }
  });

  const prevBtn = createElement("button", {
    type: "button",
    className: "btn btn-sm",
    textContent: TR.tutorial.prev,
    disabled: isFirst,
    onClick: () => {
      if (currentStep > 0) goToStep(currentStep - 1);
    }
  });

  const nextBtn = createElement("button", {
    type: "button",
    className: "btn btn-primary btn-sm",
    textContent: isLast ? TR.tutorial.finish : TR.tutorial.next,
    onClick: () => {
      if (isLast) {
        closeTutorial({ markDone: true });
        announce("Rehber tamamlandı.");
      } else {
        goToStep(currentStep + 1);
      }
    }
  });

  const headerEl = createElement("div", {
    className: "tutorial-header",
    title: "Sürükleyerek taşıyabilirsiniz"
  }, [
    createElement("div", { className: "tutorial-progress-meta" }, [
      createElement("span", {
        className: "tutorial-drag-grip",
        "aria-hidden": "true",
        textContent: "⋮⋮"
      }),
      createElement("span", {
        className: "tutorial-step-counter",
        textContent: `Adım ${currentStep + 1} / ${steps.length}`
      }),
      createElement("span", {
        className: "tutorial-step-route",
        textContent: step.label
      })
    ]),
    createElement("div", { className: "tutorial-header-actions" }, [
      minimizeBtn,
      closeBtn
    ])
  ]);

  const cardChildren = isMinimized
    ? [headerEl]
    : [
        headerEl,
        dots,
        createElement("div", { className: "tutorial-content" }, [
          createElement("h2", { className: "tutorial-title", textContent: step.title }),
          analogyBox,
          createElement("div", { className: "tutorial-section" }, [
            createElement("h3", {
              className: "tutorial-section-label",
              textContent: TR.tutorial.whatYouSeeLabel
            }),
            bullets
          ])
        ]),
        createElement("div", { className: "tutorial-actions" }, [
          skipBtn,
          createElement("div", { className: "tutorial-nav-btns" }, [prevBtn, nextBtn])
        ])
      ];

  const nextCard = createElement("aside", {
    className: `tutorial-card${isMinimized ? " tutorial-card--minimized" : ""}`,
    role: "dialog",
    "aria-modal": "false",
    "aria-label": `${TR.tutorial.dialogLabel}: ${step.title}`
  }, cardChildren);

  if (cardEl && cardEl.parentNode) {
    cardEl.parentNode.replaceChild(nextCard, cardEl);
  } else {
    document.body.appendChild(nextCard);
  }
  cardEl = nextCard;
  applyDragPosition(nextCard);
  attachDrag(headerEl, nextCard);
}

function goToStep(index) {
  const steps = getSteps();
  if (index < 0 || index >= steps.length) return;
  currentStep = index;
  navigateToStep(currentStep);
  renderTutorialCard();
  announce(`Rehber adım ${currentStep + 1} / ${steps.length}: ${steps[currentStep].title}`);
}

function attachKeyHandler() {
  teardownKeyHandler();
  keyHandler = (event) => {
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeTutorial({ markDone: true });
      announce("Rehber kapatıldı.");
    } else if (event.key === "ArrowRight") {
      const steps = getSteps();
      if (currentStep < steps.length - 1) {
        event.preventDefault();
        goToStep(currentStep + 1);
      }
    } else if (event.key === "ArrowLeft") {
      if (currentStep > 0) {
        event.preventDefault();
        goToStep(currentStep - 1);
      }
    }
  };
  document.addEventListener("keydown", keyHandler);
}

export function startTutorial() {
  removePrompt();
  currentStep = 0;
  isMinimized = false;
  dragPos = null;
  navigateToStep(0);
  renderTutorialCard();
  attachKeyHandler();
  announce(`Rehber başlatıldı. Adım 1 / ${getSteps().length}.`);
}

export function maybeShowTutorialPrompt() {
  if (readDoneFlag()) return;
  if (promptEl || cardEl) return;

  const dismiss = () => {
    writeDoneFlag();
    removePrompt();
    announce("Rehber önerisi kapatıldı.");
  };

  promptEl = createElement("aside", {
    className: "tutorial-prompt",
    role: "region",
    "aria-label": "Hızlı başlangıç rehberi"
  }, [
    createElement("div", { className: "tutorial-prompt-copy" }, [
      createElement("span", {
        className: "tutorial-prompt-eyebrow",
        textContent: TR.tutorial.promptEyebrow
      }),
      createElement("p", {
        className: "tutorial-prompt-text",
        textContent: TR.tutorial.promptText
      })
    ]),
    createElement("div", { className: "tutorial-prompt-actions" }, [
      createElement("button", {
        type: "button",
        className: "btn btn-primary btn-sm",
        textContent: TR.tutorial.promptStart,
        onClick: () => startTutorial()
      }),
      createElement("button", {
        type: "button",
        className: "btn btn-ghost btn-sm",
        textContent: TR.tutorial.promptDismiss,
        onClick: dismiss
      })
    ])
  ]);

  const mainEl = document.getElementById("main-content");
  if (mainEl) {
    mainEl.prepend(promptEl);
  } else {
    document.body.appendChild(promptEl);
  }
}
