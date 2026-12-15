import { CATEGORIES, CAT_ICONS, SORT_OPTIONS, countByCategory } from "../../utils/product.js";

export default function FilterDrawer({
  open, onClose, products,
  selectedCategory, setSelectedCategory,
  priceRange, setPriceRange, ceiling,
  sortBy, setSortBy,
  hasActiveFilters, clearFilters, resultCount,
}) {
  const step = Math.max(1, Math.floor(ceiling / 100));

  return (
    <>
      <div className={`ms-overlay ${open ? "open" : ""}`} onClick={onClose} />
      <aside className={`ms-drawer left ${open ? "open" : ""}`}>
        <div className="ms-drawer-head">
          <b>Filters</b>
          <button type="button" onClick={onClose} aria-label="Close filters">✕</button>
        </div>

        <div className="ms-drawer-body">
          <h4>Categories</h4>
          {CATEGORIES.map((cat) => (
            <button type="button" key={cat}
              className={`ms-filter-cat ${selectedCategory === cat ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat)}>
              <span>{CAT_ICONS[cat]} {cat}</span><em>{countByCategory(products, cat)}</em>
            </button>
          ))}

          <h4>Price Range</h4>
          <p><b>${priceRange[0].toLocaleString()}</b> — <b>${priceRange[1].toLocaleString()}</b></p>
          <label>Minimum
            <input type="range" min={0} max={ceiling} step={step} value={priceRange[0]}
              onChange={(e) => setPriceRange([Math.min(Number(e.target.value), priceRange[1] - step), priceRange[1]])} />
          </label>
          <label>Maximum
            <input type="range" min={0} max={ceiling} step={step} value={priceRange[1]}
              onChange={(e) => setPriceRange([priceRange[0], Math.max(Number(e.target.value), priceRange[0] + step)])} />
          </label>
          <button type="button" className="ms-link" onClick={() => setPriceRange([0, ceiling])}>Reset Price</button>

          <h4>Sort By</h4>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div className="ms-drawer-foot">
          {hasActiveFilters && (
            <button type="button" className="ms-btn outline full" onClick={clearFilters}>✕ Clear All Filters</button>
          )}
          <button type="button" className="ms-btn full" onClick={onClose}>
            Show {resultCount} result{resultCount !== 1 ? "s" : ""}
          </button>
        </div>
      </aside>
    </>
  );
}
