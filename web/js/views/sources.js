import {
  announce,
  createElement,
  createSvgIcon,
  formatInteger,
  formatUtc,
  renderStatePill,
  truncateHash
} from "../format.js";
import { TR } from "../i18n-tr.js";
import { getSources, verifySources } from "../api.js";
import { indexSources, setState } from "../store.js";
import { createSortableTable } from "../components/table.js";
import { createSourceBadge } from "../components/source-badge.js";

function mapStatus(s) {
  if (s.status === "verified" && s.http_status === 200) return "verified";
  if (s.status === "cached" && s.http_status === 200) return "cached";
  if (s.status === "failed") return "failed";
  return "pending";
}

export async function mount(container, state) {
  const verifyBtn = createElement("button", {
    type: "button",
    className: "btn btn-primary",
    onClick: async () => {
      verifyBtn.disabled = true;
      verifyBtn.textContent = "Doğrulanıyor…";
      try {
        await verifySources();
        const res = await getSources();
        const list = Array.isArray(res?.data) ? res.data : (res?.data?.sources || []);
        setState({ sources: list, sourcesMap: indexSources(list), sourcesStatus: "ready" });
        announce("Kaynak bütünlük doğrulaması tamamlandı.");
        await mount(container, { ...state, sources: list, sourcesMap: indexSources(list) });
      } catch (err) {
        announce(`Doğrulama hatası: ${err.message}`);
        verifyBtn.disabled = false;
        verifyBtn.textContent = TR.actions.verify;
      }
    }
  }, [createSvgIcon("check", "icon icon-sm"), TR.actions.verify]);

  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: TR.sources.eyebrow }),
      createElement("h1", { className: "view-title", textContent: TR.sources.title }),
      createElement("p", { className: "view-lead", textContent: TR.sources.lead })
    ]),
    verifyBtn
  ]);

  const list = Array.isArray(state.sources) ? state.sources : [];
  const table = createSortableTable({
    caption: "28 doğrulanabilir veri ve yöntem kaynağı",
    initialSort: { key: "source_id", dir: "asc" },
    emptyText: "Kaynak kayıt defteri henüz yüklenmedi.",
    columns: [
      { key: "source_id", label: "ID", sortable: true, render: (r) => createSourceBadge({ title: r.title, data_sources: [r.source_id], method_sources: [] }) },
      { key: "title", label: "Başlık", sortable: true },
      { key: "publisher", label: "Yayıncı", sortable: true },
      {
        key: "storage",
        label: "Tür",
        render: (r) => (["SRC-01", "SRC-02", "SRC-03", "SRC-04"].includes(r.source_id) ? TR.common.localFile : TR.common.referenceSummary)
      },
      { key: "status", label: "Durum", sortable: true, render: (r) => renderStatePill(mapStatus(r)) },
      { key: "http_status", label: "HTTP", sortable: true, numeric: true, render: (r) => (r.http_status ?? "—") },
      { key: "record_count", label: "Kayıt", sortable: true, numeric: true, render: (r) => (r.record_count !== null && r.record_count !== undefined ? formatInteger(r.record_count) : "—") },
      { key: "retrieved_utc", label: "Alınma (UTC)", sortable: true, render: (r) => formatUtc(r.retrieved_utc) },
      { key: "sha256", label: "SHA-256", render: (r) => createElement("span", { className: "mono", textContent: truncateHash(r.sha256, 8, 6) }) }
    ],
    rows: list
  });

  container.replaceChildren(
    header,
    createElement("section", { className: "panel" }, [table])
  );
}

export function unmount() {}
