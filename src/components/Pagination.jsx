import "./Pagination.css";

// Builds [1, "…", 4, 5, 6, "…", 20]
function pageList(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

export default function Pagination({ pagination, label = "items", scrollTargetRef }) {
  const { page, setPage, totalPages, total, from, to } = pagination;
  if (total <= pagination.pageSize) return null;

  const go = (p) => {
    if (p < 1 || p > totalPages || p === page) return;
    setPage(p);
    const el = scrollTargetRef?.current;
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav className="pg" aria-label="Pagination">
      <span className="pg-info">Showing {from}–{to} of {total} {label}</span>
      <div className="pg-controls">
        <button type="button" className="pg-btn" onClick={() => go(page - 1)} disabled={page === 1} aria-label="Previous page">‹ Prev</button>
        {pageList(page, totalPages).map((p, i) =>
          p === "…" ? (
            <span key={`gap${i}`} className="pg-gap">…</span>
          ) : (
            <button
              key={p}
              type="button"
              className={`pg-btn pg-num${p === page ? " active" : ""}`}
              onClick={() => go(p)}
              aria-current={p === page ? "page" : undefined}
            >
              {p}
            </button>
          )
        )}
        <button type="button" className="pg-btn" onClick={() => go(page + 1)} disabled={page === totalPages} aria-label="Next page">Next ›</button>
      </div>
    </nav>
  );
}
