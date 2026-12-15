import Icon from "../Icon.jsx";
import { fallbackTo, getDiscount, productImage, PLACEHOLDER } from "../../utils/product.js";
import "./product.css";

// The "Add to Cart" + "Buy Now" pair, used by the card and by the product view
export function ProductActions({ product, cartQty = 0, onAddToCart, onBuyNow }) {
  const soldOut = product.stock <= 0;
  return (
    <div className="pc-actions">
      <button type="button" className="pc-btn" disabled={soldOut} onClick={() => onAddToCart(product)}>
        <Icon name="cart" size={16} /> {cartQty > 0 ? `In Cart (${cartQty})` : "Add to Cart"}
      </button>
      <button type="button" className="pc-btn outline" disabled={soldOut} onClick={() => onBuyNow(product)}>
        {soldOut ? "Unavailable" : "Buy Now"}
      </button>
    </div>
  );
}

/*
  The one product card for the whole app.
  - Shop pages pass onAddToCart / onBuyNow and get the two buttons.
  - Other pages (admin) pass their own buttons as children instead.
  - The heart, the click-to-view and the "Remove" link appear only if you pass their handler.
*/
export default function ProductCard({
  product, cartQty = 0, wishlisted = false, className = "",
  onOpen, onAddToCart, onBuyNow, onToggleWishlist, onRemoveFromCart, children,
}) {
  const price = parseFloat(product.price) || 0;
  const discount = getDiscount(product);
  const open = onOpen ? () => onOpen(product) : undefined;

  return (
    <article className={`pc ${className}`}>
      <div className="pc-media">
        <button type="button" className="pc-image" onClick={open} disabled={!open} aria-label={`View ${product.name}`}>
          <img src={productImage(product)} alt={product.name || "Product"} onError={fallbackTo(PLACEHOLDER)} />
        </button>
        {discount && <span className="pc-badge">-{discount.percent}%</span>}
        {onToggleWishlist && (
          <button type="button" className={`pc-wish ${wishlisted ? "active" : ""}`}
            onClick={() => onToggleWishlist(product)}
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}>
            <Icon name="heart" size={18} filled={wishlisted} />
          </button>
        )}
      </div>

      <div className="pc-body">
        <h3 className={`pc-name ${open ? "link" : ""}`} onClick={open}>{product.name || "Unnamed Product"}</h3>
        {product.category && <span className="pc-category">{product.category}</span>}
        <span className={`pc-stock ${product.stock <= 0 ? "out" : product.stock < 10 ? "low" : ""}`}>
          {product.stock <= 0 ? "Out of stock" : product.stock < 10 ? `Only ${product.stock} left` : `${product.stock} in stock`}
        </span>
        <div className="pc-price">
          <strong>${price.toFixed(2)}</strong>
          {discount && <s>${discount.old.toFixed(2)}</s>}
          {onRemoveFromCart && cartQty > 0 && (
            <button type="button" className="pc-remove" onClick={() => onRemoveFromCart(product.id)}>Remove</button>
          )}
        </div>
        {children ?? <ProductActions product={product} cartQty={cartQty} onAddToCart={onAddToCart} onBuyNow={onBuyNow} />}
      </div>
    </article>
  );
}
