import { Link } from "react-router-dom";
import { fallbackTo, productImage, PLACEHOLDER } from "../../utils/product.js";
import { getShipping } from "../../utils/cart.js";

export default function CartDrawer({
  open, onClose, cart, lastAdded, count, total,
  onChangeQty, onRemove, onClear, onCheckout,
}) {
  const subtotal = parseFloat(total);
  const shipping = getShipping(subtotal);

  return (
    <>
      <div className={`ms-overlay ${open ? "open" : ""}`} onClick={onClose} />
      <aside className={`ms-drawer right ${open ? "open" : ""}`}>
        <div className="ms-drawer-head">
          <b>🛒 Your Cart {count > 0 && `(${count})`}</b>
          <button type="button" onClick={onClose} aria-label="Close cart">✕</button>
        </div>

        {lastAdded && <div className="ms-added">✅ <b>{lastAdded.name}</b> added!</div>}

        <div className="ms-drawer-body">
          {cart.length === 0 && <p className="ms-empty-note">Your cart is empty. Add some products to get started.</p>}
          {cart.map((item) => {
            const price = parseFloat(item.price) || 0;
            return (
              <div className="ms-cart-item" key={item.id}>
                <img src={productImage(item)} alt={item.name} onError={fallbackTo(PLACEHOLDER)} />
                <div>
                  <b>{item.name}</b>
                  <small>${price.toFixed(2)} each · ${(price * item.quantity).toFixed(2)}</small>
                </div>
                <div className="ms-qty">
                  <button type="button" onClick={() => onChangeQty(item.id, -1)}>−</button>
                  <span>{item.quantity}</span>
                  <button type="button" onClick={() => onChangeQty(item.id, 1)}>+</button>
                  <button type="button" onClick={() => onRemove(item.id)} aria-label="Remove">🗑️</button>
                </div>
              </div>
            );
          })}
        </div>

        {cart.length > 0 && (
          <div className="ms-drawer-foot">
            <p><span>Subtotal</span><span>${total}</span></p>
            <p><span>Shipping</span><span>{shipping === 0 ? "FREE ✓" : "$9.99"}</span></p>
            <p className="grand"><span>Total</span><span>${(subtotal + shipping).toFixed(2)}</span></p>
            <div className="ms-card-actions">
              <Link to="/cart" className="ms-btn outline grow" onClick={onClose}>View Cart</Link>
              <button type="button" className="ms-btn grow" onClick={() => { onClose(); onCheckout(); }}>Checkout →</button>
            </div>
            <button type="button" className="ms-link danger" onClick={onClear}>Clear Cart</button>
          </div>
        )}
      </aside>
    </>
  );
}
