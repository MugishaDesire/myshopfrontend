export const CATEGORIES = ["All", "Electronics", "Fashion", "Food", "Art", "Beauty"];
export const PRODUCT_CATEGORIES = CATEGORIES.filter((c) => c !== "All");
export const CAT_ICONS = { All: "🏷️", Electronics: "⚡", Fashion: "👗", Food: "🍽️", Art: "🎨", Beauty: "💄" };
export const SORT_OPTIONS = [
  { value: "default",    label: "Featured" },
  { value: "price-low",  label: "Price: Low → High" },
  { value: "price-high", label: "Price: High → Low" },
  { value: "name",       label: "Name: A → Z" },
  { value: "stock",      label: "Most in Stock" },
];

export const PLACEHOLDER = "https://placehold.co/300x200/e5e7eb/374151?text=No+Image";
export const PLACEHOLDER_LG = "https://placehold.co/600x500/e5e7eb/374151?text=No+Image";

const API_URL = (import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`).replace(/\/$/, "");

// Works with a raw database row, a wishlist item or a cart item
export function productImage(product, fallback = PLACEHOLDER) {
  const image = product.imageUrl || product.image || product.image_url || product.img;
  if (!image) return fallback;
  if (image.startsWith("http://") || image.startsWith("https://")) return image;
  return `${API_URL}${image.startsWith("/") ? image : `/uploads/${image}`}`;
}

// Use as <img onError={fallbackTo(PLACEHOLDER)} />
export const fallbackTo = (src) => (e) => {
  e.target.onerror = null;
  e.target.src = src;
};

// Turn a raw database row into the shape the shop pages expect
export function normaliseProduct(raw) {
  return {
    ...raw,
    id: raw.id ?? raw.product_id ?? raw.productId,
    price: parseFloat(raw.price) || 0,
    stock: parseInt(raw.stock ?? raw.quantity ?? 0, 10) || 0,
    category: (raw.category || raw.Category || "").trim(),
  };
}

// Discount is shown only if your database really has a higher "old" price
export function getDiscount(product) {
  const price = parseFloat(product.price) || 0;
  const old = parseFloat(product.old_price ?? product.original_price) || 0;
  if (old <= price || price <= 0) return null;
  return { old, percent: Math.round((1 - price / old) * 100) };
}

const inCategory = (product, category) =>
  category === "All" || product.category?.toLowerCase() === category.toLowerCase();

export const countByCategory = (products, category) =>
  products.filter((p) => inCategory(p, category)).length;

// Search + category + price + sort, shared by the home page and the dashboard
export function filterProducts(products, { search, category, priceRange, sortBy }) {
  const query = search.toLowerCase().trim();
  return products
    .filter((p) => {
      const price = parseFloat(p.price) || 0;
      const matchSearch = !query || [p.name, p.description, p.category].some((f) => f?.toLowerCase().includes(query));
      const matchPrice = price === 0 || (price >= priceRange[0] && price <= priceRange[1]);
      return matchSearch && matchPrice && inCategory(p, category);
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "price-low":  return a.price - b.price;
        case "price-high": return b.price - a.price;
        case "name":       return (a.name || "").localeCompare(b.name || "");
        case "stock":      return b.stock - a.stock;
        default:           return 0;
      }
    });
}
