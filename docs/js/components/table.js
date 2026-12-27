import { createElement } from "../format.js";
import { TR } from "../i18n-tr.js";

export function createSortableTable({
  columns,
  rows,
  caption = "",
  initialSort = null,
  emptyText = TR.common.empty
}) {
  let sortKey = initialSort?.key || null;
  let sortDir = initialSort?.dir || "asc";

  const wrapper = createElement("div", { className: "table-wrap" });

  function getSortedRows() {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    return [...rows].sort((a, b) => {
      const av = col?.sortValue ? col.sortValue(a) : a[sortKey];
      const bv = col?.sortValue ? col.sortValue(b) : b[sortKey];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      const cmp = typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av).localeCompare(String(bv), "tr");
      return sortDir === "asc" ? cmp : -cmp;
    });
  }

  function render() {
    const sorted = getSortedRows();
    const thead = createElement("thead", {}, [
      createElement("tr", {},
        columns.map((col) => {
          const thClass = col.numeric ? "num" : "";
          const ariaSort = sortKey === col.key
            ? (sortDir === "asc" ? "ascending" : "descending")
            : "none";
          if (!col.sortable) {
            return createElement("th", { scope: "col", className: thClass, textContent: col.label });
          }
          const arrow = sortKey === col.key ? (sortDir === "asc" ? " ↑" : " ↓") : "";
          return createElement("th", { scope: "col", className: thClass, "aria-sort": ariaSort }, [
            createElement("button", {
              type: "button",
              className: "sort-btn",
              textContent: `${col.label}${arrow}`,
              onClick: () => {
                if (sortKey === col.key) {
                  sortDir = sortDir === "asc" ? "desc" : "asc";
                } else {
                  sortKey = col.key;
                  sortDir = col.numeric ? "desc" : "asc";
                }
                render();
              }
            })
          ]);
        })
      )
    ]);

    const tbody = createElement("tbody");
    if (!sorted.length) {
      tbody.appendChild(createElement("tr", {}, [
        createElement("td", {
          colSpan: columns.length,
          className: "muted",
          style: "text-align:center; padding: 24px;",
          textContent: emptyText
        })
      ]));
    } else {
      for (const row of sorted) {
        const tr = createElement("tr", {},
          columns.map((col) => {
            const content = col.render ? col.render(row) : (row[col.key] ?? TR.common.missingValue);
            return createElement("td", { className: col.numeric ? "num" : "" }, [
              content instanceof Node ? content : String(content)
            ]);
          })
        );
        tbody.appendChild(tr);
      }
    }

    const table = createElement("table", { className: "data-table" }, [
      caption ? createElement("caption", { className: "sr-only", textContent: caption }) : null,
      thead,
      tbody
    ]);

    wrapper.replaceChildren(table);
  }

  render();
  return wrapper;
}
