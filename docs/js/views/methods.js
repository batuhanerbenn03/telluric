import { createElement } from "../format.js";
import { TR } from "../i18n-tr.js";
import { renderFormula } from "../components/formula.js";
import { createSourceBadge } from "../components/source-badge.js";

export async function mount(container) {
  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.methods.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.methods.title }),
      createElement("p", { className: "view-lead", textContent: TR.methods.lead })
    ])
  ]);

  const grid = createElement("section", { className: "method-grid" }, [
    renderFormula("haversine", { data_sources: [], method_sources: ["SRC-11"], state: "derived" }),
    renderFormula("st_dbscan", { data_sources: [], method_sources: ["SRC-12", "SRC-13"], state: "derived" }),
    renderFormula("group_weight", { data_sources: [], method_sources: ["SRC-12", "SRC-13", "SRC-17"], state: "derived" }),
    renderFormula("vmf", { data_sources: [], method_sources: ["SRC-14", "SRC-15", "SRC-16", "SRC-18"], state: "derived" }),
    renderFormula("info_gain", { data_sources: [], method_sources: ["SRC-19", "SRC-20"], state: "derived" }),
    renderFormula("max_coverage", { data_sources: [], method_sources: ["SRC-21"], state: "derived" })
  ]);

  const limitations = createElement("section", { className: "panel stack" }, [
    createElement("div", { className: "row-between" }, [
      createElement("h2", { className: "panel-title", textContent: "Bilimsel sınırlar ve yorum ilkeleri" }),
      createSourceBadge({ title: "Bilimsel sınırlar", data_sources: [], method_sources: ["SRC-23"], state: "experimental" })
    ]),
    createElement("p", {
      className: "section-subtitle",
      textContent: "Haversine formülü odak derinliğini hariç tutan yaklaşık bir yüzey (epikentral) mesafesidir. Kümeleme ve göreli yoğunluk sonuçları geriye dönük keşif ve istatistiksel değerlendirme içindir; deprem tahmini, erken uyarı veya gerçek uydu geçiş planı olarak yorumlanamaz."
    }),
    createElement("p", {
      className: "section-subtitle",
      textContent: "Plate Carrée (SRC-22) yalnızca görsel gösterim içindir; tüm bilimsel hesaplamalar küre üzerinde yapılır."
    })
  ]);

  container.replaceChildren(header, grid, limitations);
}

export function unmount() {}
