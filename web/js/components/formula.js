import { createElement } from "../format.js";
import { createSourceBadge } from "./source-badge.js";

const MATH_NS = "http://www.w3.org/1998/Math/MathML";

function m(tag, attrs = {}, children = []) {
  const el = document.createElementNS(MATH_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const c of list) {
    if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
  return el;
}

const FORMULAS = {
  haversine: {
    title: "Haversine küresel mesafe (R = 6371,0 km)",
    summary: "Yer yüzeyi üzerindeki iki merkez nokta arasındaki yaklaşık epikentral büyük daire mesafesi.",
    build: () => m("math", { display: "block" }, [
      m("mi", {}, "d"), m("mo", {}, "="), m("mn", {}, "2"), m("mi", {}, "R"),
      m("mo", {}, "arcsin"),
      m("mo", {}, "("),
      m("msqrt", {}, [
        m("msup", {}, [m("mi", {}, "sin"), m("mn", {}, "2")]),
        m("mfrac", {}, [m("mi", {}, "Δφ"), m("mn", {}, "2")]),
        m("mo", {}, "+"),
        m("mi", {}, "cos"), m("msub", {}, [m("mi", {}, "φ"), m("mn", {}, "1")]),
        m("mi", {}, "cos"), m("msub", {}, [m("mi", {}, "φ"), m("mn", {}, "2")]),
        m("msup", {}, [m("mi", {}, "sin"), m("mn", {}, "2")]),
        m("mfrac", {}, [m("mi", {}, "Δλ"), m("mn", {}, "2")])
      ]),
      m("mo", {}, ")")
    ])
  },
  st_dbscan: {
    title: "İki koşullu mekânsal-zamansal komşuluk",
    summary: "Bir olayın çekirdek nokta olabilmesi için kendisi dahil en az m komşusu olmalıdır.",
    build: () => m("math", { display: "block" }, [
      m("mi", {}, "N"), m("mo", {}, "("), m("mi", {}, "i"), m("mo", {}, ")"), m("mo", {}, "="),
      m("mo", {}, "{"), m("mi", {}, "j"), m("mo", {}, ":"),
      m("mi", {}, "d"), m("mo", {}, "("), m("mi", {}, "i"), m("mo", {}, ","), m("mi", {}, "j"), m("mo", {}, ")"),
      m("mo", {}, "≤"), m("msub", {}, [m("mi", {}, "ε"), m("mi", {}, "s")]),
      m("mo", {}, "∧"),
      m("mo", {}, "|"), m("msub", {}, [m("mi", {}, "t"), m("mi", {}, "i")]),
      m("mo", {}, "−"), m("msub", {}, [m("mi", {}, "t"), m("mi", {}, "j")]), m("mo", {}, "|"),
      m("mo", {}, "≤"), m("msub", {}, [m("mi", {}, "ε"), m("mi", {}, "t")]),
      m("mo", {}, "}")
    ])
  },
  vmf: {
    title: "Üç boyutlu von Mises–Fisher çekirdeği",
    summary: "Birim küre S² üzerinde yönlü olasılık yoğunluğu çekirdeği (κ ≥ 0).",
    build: () => m("math", { display: "block" }, [
      m("msub", {}, [m("mi", {}, "K"), m("mi", {}, "κ")]),
      m("mo", {}, "("), m("mi", {}, "x"), m("mo", {}, ","), m("mi", {}, "μ"), m("mo", {}, ")"),
      m("mo", {}, "="),
      m("mfrac", {}, [
        m("mi", {}, "κ"),
        m("mrow", {}, [m("mn", {}, "4"), m("mi", {}, "π"), m("mo", {}, "sinh"), m("mi", {}, "κ")])
      ]),
      m("mo", {}, "exp"),
      m("mo", {}, "("), m("mi", {}, "κ"),
      m("msup", {}, [m("mi", {}, "μ"), m("mo", {}, "⊤")]), m("mi", {}, "x"),
      m("mo", {}, ")")
    ])
  },
  info_gain: {
    title: "Ortalama log yoğunluk kazancı (nats / event)",
    summary: "Tekdüze küresel dağılıma (1 / 4π) göre test kümesi üzerindeki ortalama bilgi kazancı.",
    build: () => m("math", { display: "block" }, [
      m("mi", {}, "IG"), m("mo", {}, "="),
      m("mfrac", {}, [m("mn", {}, "1"), m("msub", {}, [m("mi", {}, "N"), m("mi", {}, "test")])]),
      m("munderover", {}, [m("mo", {}, "∑"), m("mrow", {}, [m("mi", {}, "i"), m("mo", {}, "="), m("mn", {}, "1")]), m("msub", {}, [m("mi", {}, "N"), m("mi", {}, "test")])]),
      m("mo", {}, "log"),
      m("mfrac", {}, [
        m("mrow", {}, [m("mi", {}, "p"), m("mo", {}, "("), m("msub", {}, [m("mi", {}, "x"), m("mi", {}, "i")]), m("mo", {}, ")")]),
        m("mrow", {}, [m("mn", {}, "1"), m("mo", {}, "/"), m("mo", {}, "("), m("mn", {}, "4"), m("mi", {}, "π"), m("mo", {}, ")")])
      ])
    ])
  },
  max_coverage: {
    title: "Maksimum kapsama ve açgözlü yaklaşım sınırı",
    summary: "Sabit bütçe K altında ağırlıksız maksimum kapsama problemi için teorik alt sınır.",
    build: () => m("math", { display: "block" }, [
      m("mi", {}, "F"), m("mo", {}, "("), m("msub", {}, [m("mi", {}, "A"), m("mi", {}, "greedy")]), m("mo", {}, ")"),
      m("mo", {}, "≥"),
      m("mo", {}, "("), m("mn", {}, "1"), m("mo", {}, "−"),
      m("msup", {}, [
        m("mrow", {}, [m("mo", {}, "("), m("mn", {}, "1"), m("mo", {}, "−"), m("mfrac", {}, [m("mn", {}, "1"), m("mi", {}, "K")]), m("mo", {}, ")")]),
        m("mi", {}, "K")
      ]),
      m("mo", {}, ")"),
      m("mi", {}, "F"), m("mo", {}, "("), m("msup", {}, [m("mi", {}, "A"), m("mo", {}, "*")]), m("mo", {}, ")")
    ])
  },
  group_weight: {
    title: "Küme dengeli ağırlıklandırma",
    summary: "Her küme ve her küme dışı gözlem tekil grup olarak toplam 1/G ağırlığa sahiptir.",
    build: () => m("math", { display: "block" }, [
      m("msub", {}, [m("mi", {}, "w"), m("mi", {}, "i")]),
      m("mo", {}, "="),
      m("mfrac", {}, [m("mn", {}, "1"), m("mrow", {}, [m("mi", {}, "G"), m("mo", {}, "·"), m("msub", {}, [m("mi", {}, "n"), m("mrow", {}, [m("mi", {}, "g"), m("mo", {}, "("), m("mi", {}, "i"), m("mo", {}, ")")])])])])
    ])
  }
};

export function renderFormula(methodId, provenance = null) {
  const def = FORMULAS[methodId];
  if (!def) {
    return createElement("div", { className: "formula-card" }, [
      createElement("span", { className: "muted", textContent: methodId })
    ]);
  }
  return createElement("article", { className: "formula-card" }, [
    createElement("div", { className: "row-between" }, [
      createElement("h3", { className: "panel-title", style: "font-size: 0.95rem;", textContent: def.title }),
      provenance ? createSourceBadge({ title: def.title, ...provenance }) : null
    ]),
    createElement("div", { className: "formula-math" }, [def.build()]),
    createElement("p", { className: "section-subtitle", textContent: def.summary })
  ]);
}
