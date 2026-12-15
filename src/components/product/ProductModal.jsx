import { useEffect, useState } from "react";
import { ProductActions } from "./ProductCard.jsx";
import { fallbackTo, productImage, PLACEHOLDER_LG } from "../../utils/product.js";
import "./product.css";

// The one "product view" popup. Show it with: {selected && <ProductModal product={selected} ... />}
export default function ProductModal({ product, cartQty, wishlisted, onClose, onAddToCart, onBuyNow, onToggleWishlist }) {
  const [zoomed, setZoomed] = useState(false);

  // While the popup is open: stop the page scrolling, and close on Escape
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = "unset"; };
  }, []);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const andClose = (action) => (p) => { action(p); onClose(); };

  return (
    <div className="pm-overlay" onClick={onClose}>
      <div className="pm" role="dialog" aria-modal="true" aria-label={product.name} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pm-close" onClick={onClose} aria-label="Close">✕</button>

        <div className={`pm-media ${zoomed ? "zoomed" : ""}`} onClick={() => setZoomed((z) => !z)}>
          <img src={productImage(product, PLACEHOLDER_LG)} alt={product.name} onError={fallbackTo(PLACEHOLDER_LG)} />
          <span>{zoomed ? "🔍 Zoom out" : "🔍 Zoom in"}</span>
        </div>

        <div className="pm-info">
          <h2>{product.name}</h2>
          <strong className="pm-price">${(parseFloat(product.price) || 0).toFixed(2)}</strong>
          {onToggleWishlist && (
            <button type="button" className="pm-wish" onClick={() => onToggleWishlist(product)}>
              {wishlisted ? "❤️ Wishlisted" : "🤍 Add to Wishlist"}
            </button>
          )}
          <p>{product.description || "No description available."}</p>
          <dl>
            <div><dt>Product ID</dt><dd>#{product.id}</dd></div>
            <div><dt>Category</dt><dd>{product.category || "General"}</dd></div>
            <div><dt>Availability</dt><dd>{product.stock > 0 ? "In Stock" : "Out of Stock"}</dd></div>
            <div><dt>Stock</dt><dd>{product.stock} units</dd></div>
          </dl>
          <ProductActions product={product} cartQty={cartQty}
            onAddToCart={andClose(onAddToCart)} onBuyNow={andClose(onBuyNow)} />
        </div>
      </div>
    </div>
  );
}
