import { CATEGORIES, CAT_ICONS, productImage } from "../../utils/product.js";

export default function CategoryShowcase({ products, selectedCategory, onSelectCategory }) {
  return (
    <section>
      <div className="ms-section-head">
        <h2>Shop by Category</h2>
        <button type="button" onClick={() => onSelectCategory("All")}>View All Categories →</button>
      </div>

      <div className="ms-categories">
        {CATEGORIES.filter((c) => c !== "All").map((cat) => {
          const inCategory = products.filter((p) => p.category.toLowerCase() === cat.toLowerCase());
          const photo = inCategory.find((p) => p.image)
          ?? inCategory.find((p) => p.imageUrl);
          return (
            <button type="button" key={cat}
              className={`ms-category ${selectedCategory === cat ? "active" : ""}`}
              onClick={() => onSelectCategory(cat)}>
              <div className="ms-category-art">
                {photo ? <img src={productImage(photo)} alt="" /> : <span>{CAT_ICONS[cat]}</span>}
              </div>
              <b>{cat}</b>
              <small>{inCategory.length} item{inCategory.length !== 1 ? "s" : ""}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}
