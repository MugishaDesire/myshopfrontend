import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import usePagination from "../hooks/usePagination.js";
import Pagination from "../components/Pagination.jsx";
import useCart from "../hooks/useCart.js";
import useWishlist from "../hooks/useWishlist.js";
import useCheckout from "../hooks/useCheckout.js";
import ProductCard from "../components/product/ProductCard.jsx";
import ProductModal from "../components/product/ProductModal.jsx";
import { getUser } from "../utils/storage.js";

export default function Wishlist() {
  const [user] = useState(getUser);
  const { wishlist, removeFromWishlist: removeSaved, clearWishlist } = useWishlist();
  const wishlistPager = usePagination(wishlist);
  const gridRef = useRef(null);
  const { cart, count: totalItemsInCart, addToCart: addItem, quantityOf } = useCart();
  const { buyNow, checkout } = useCheckout();
  const [notification, setNotification] = useState(null);
  const [removingId, setRemovingId] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);

  // ── Notification ────────────────────────────────────────────────
  const showNotification = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // ── Remove from wishlist ────────────────────────────────────────
  const removeFromWishlist = (product) => {
    setRemovingId(product.id);
    setTimeout(() => {
      removeSaved(product.id);
      setRemovingId(null);
      showNotification("Removed from wishlist", "info");
    }, 300);
  };

  const addToCart = (product) => {
    addItem(product);
    showNotification(`🛒 ${product.name} added to cart!`);
  };

  const moveAllToCart = () => {
    wishlist.forEach((product) => addItem(product));
    showNotification(`🛒 All ${wishlist.length} items moved to cart!`);
  };

  return (
    <>
      {/* Floating notification */}
      {notification && (
        <div className={`notif notif-${notification.type}`}>
          {notification.message}
        </div>
      )}

      <div className="wl-page">
        {/* ── NAV ── */}
        <nav className="wl-nav">
          <div className="wl-nav-inner">
            <Link to="/userdashboard" className="wl-nav-back">← Dashboard</Link>
            <div className="wl-nav-brand"> 🛍️ MyShop</div>
            <div className="wl-nav-right">
              <Link to="/userdashboard" className="wl-cart-link">
                🛒
                {totalItemsInCart > 0 && (
                  <span className="cart-bubble">{totalItemsInCart}</span>
                )}
              </Link>
              <Link to="/profile" className="wl-avatar">
                {(user?.fullname || user?.email || "U").charAt(0).toUpperCase()}
              </Link>
            </div>
          </div>
        </nav>

        {/* ── HERO ── */}
        <div className="wl-hero">
          <div className="wl-hero-inner">
            <div className="wl-hero-text">
              <h1 className="wl-hero-title">My Wishlist</h1>
              <p className="wl-hero-sub">
                {wishlist.length === 0
                  ? "Your wishlist is empty"
                  : `${wishlist.length} item${wishlist.length !== 1 ? "s" : ""} saved`}
              </p>
            </div>
            {wishlist.length > 0 && (
              <div className="wl-hero-actions">
                <button className="btn-move-all" onClick={moveAllToCart}>
                  🛒 Move All to Cart
                </button>
                <button
                  className="btn-clear-all"
                  onClick={() => {
                    if (window.confirm("Clear your entire wishlist?")) {
                      clearWishlist();
                      showNotification("Wishlist cleared", "info");
                    }
                  }}
                >
                  Clear All
                </button>
              </div>
            )}
          </div>
          {/* Decorative hearts */}
          <div className="wl-hero-deco">
            {["💛","🤍","💛","🤍","💛","🤍","💛"].map((h, i) => (
              <span key={i} className="deco-heart" style={{ animationDelay: `${i * 0.4}s`, left: `${8 + i * 13}%` }}>{h}</span>
            ))}
          </div>
        </div>

        {/* ── CONTENT ── */}
        <div className="wl-content">
          {wishlist.length === 0 ? (
            /* Empty state */
            <div className="wl-empty">
              <div className="empty-heart">💔</div>
              <h2>Nothing saved yet</h2>
              <p>Browse our products and tap the heart icon to save items you love</p>
              <div className="empty-actions">
                <Link to="/" className="btn-browse">Browse Products</Link>
                <Link to="/userdashboard" className="btn-browse-outline">Go to Dashboard</Link>
              </div>
            </div>
          ) : (
            <div className="wl-grid" ref={gridRef}>
              {wishlistPager.pageItems.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  cartQty={quantityOf(item.id)}
                  wishlisted
                  className={removingId === item.id ? "removing" : ""}
                  onOpen={setSelectedProduct}
                  onAddToCart={addToCart}
                  onBuyNow={buyNow}
                  onToggleWishlist={removeFromWishlist}
                />
              ))}
              <Pagination pagination={wishlistPager} label="products" scrollTargetRef={gridRef} />
            </div>
          )}
        </div>

        {/* Cart CTA if items in cart */}
        {totalItemsInCart > 0 && (
          <div className="wl-cart-cta">
            <div className="cta-inner">
              <span>🛒 {totalItemsInCart} item{totalItemsInCart !== 1 ? "s" : ""} in your cart</span>
              <button
                className="cta-checkout"
                onClick={() => checkout(cart)}
              >
                Checkout Now →
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          cartQty={quantityOf(selectedProduct.id)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onBuyNow={buyNow}
        />
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=Mulish:wght@300;400;500;600;700&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .wl-page {
          min-height: 100vh;
          background: #f3f4f6;
          font-family: 'Mulish', sans-serif;
          padding-bottom: 6rem;
        }

        /* ── NOTIFICATION ── */
        .notif {
          position: fixed;
          top: 1.5rem;
          right: 1.5rem;
          z-index: 9999;
          padding: 0.85rem 1.5rem;
          border-radius: 12px;
          font-weight: 600;
          font-size: 0.9rem;
          font-family: 'Mulish', sans-serif;
          box-shadow: 0 8px 30px rgba(0,0,0,0.12);
          animation: notifIn 0.35s cubic-bezier(.34,1.56,.64,1);
        }
        @keyframes notifIn {
          from { opacity: 0; transform: translateX(80px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        .notif-success { background: #1f2937; color: white; }
        .notif-info    { background: #f3f4f6; color: #4b5563; border: 1px solid #e5e7eb; }

        /* ── NAV ── */
        .wl-nav {
          background: white;
          border-bottom: 1px solid #fde4e4;
          position: sticky;
          top: 0;
          z-index: 100;
          box-shadow: 0 2px 16px rgba(220,38,38,0.06);
        }
        .wl-nav-inner {
          max-width: 1200px;
          margin: 0 auto;
          padding: 0 2rem;
          height: 64px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .wl-nav-back {
          text-decoration: none;
          color: #111827;
          font-weight: 700;
          font-size: 0.875rem;
          transition: gap 0.2s;
          letter-spacing: 0.02em;
        }
        .wl-nav-back:hover { opacity: 0.7; }
        .wl-nav-brand {
          font-family: 'Syne', sans-serif;
          font-size: 1.3rem;
          font-weight: 800;
          color: #111827;
        }
        .wl-nav-right {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .wl-cart-link {
          position: relative;
          font-size: 1.4rem;
          text-decoration: none;
        }
        .cart-bubble {
          position: absolute;
          top: -6px;
          right: -8px;
          background: #111827;
          color: #ffffff;
          font-size: 0.65rem;
          font-weight: 800;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Syne', sans-serif;
        }
        .wl-avatar {
          width: 36px;
          height: 36px;
          background: #111827;
          color: #ffffff;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 0.9rem;
          text-decoration: none;
          font-family: 'Syne', sans-serif;
        }

        /* ── HERO ── */
        .wl-hero {
          background: #f9fafb;
          border-bottom: 2px solid #d1d5db;
          padding: 3rem 2rem 2.5rem;
          position: relative;
          overflow: hidden;
        }
        .wl-hero-inner {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1.5rem;
          position: relative;
          z-index: 2;
        }
        .wl-hero-title {
          font-family: 'Syne', sans-serif;
          font-size: 2.8rem;
          font-weight: 800;
          color: #111827;
          line-height: 1;
          margin-bottom: 0.5rem;
        }
        .wl-hero-sub {
          color: #111827;
          font-size: 1rem;
          font-weight: 500;
          opacity: 0.8;
        }
        .wl-hero-actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .btn-move-all {
          background: #111827;
          color: #ffffff;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 50px;
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
          font-family: 'Mulish', sans-serif;
          transition: all 0.2s;
          box-shadow: 0 4px 14px rgba(17,24,39,0.21);
        }
        .btn-move-all:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(17,24,39,0.22); }
        .btn-clear-all {
          background: white;
          color: #111827;
          border: 2px solid #d1d5db;
          padding: 0.75rem 1.5rem;
          border-radius: 50px;
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
          font-family: 'Mulish', sans-serif;
          transition: all 0.2s;
        }
        .btn-clear-all:hover { border-color: #111827; background: #f9fafb; }

        /* Floating hearts */
        .wl-hero-deco { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
        .deco-heart {
          position: absolute;
          font-size: 1.5rem;
          opacity: 0.15;
          animation: floatHeart 6s ease-in-out infinite;
          bottom: 0;
        }
        @keyframes floatHeart {
          0%,100% { transform: translateY(0) rotate(-10deg); }
          50%      { transform: translateY(-30px) rotate(10deg); }
        }

        /* ── CONTENT ── */
        .wl-content {
          max-width: 1200px;
          margin: 2.5rem auto;
          padding: 0 1.5rem;
        }

        /* ── EMPTY STATE ── */
        .wl-empty {
          text-align: center;
          padding: 5rem 2rem;
          background: white;
          border-radius: 24px;
          border: 2px dashed #d1d5db;
        }
        .empty-heart {
          font-size: 5rem;
          margin-bottom: 1.5rem;
          animation: pulse 2s ease-in-out infinite;
        }
        @keyframes pulse {
          0%,100% { transform: scale(1); }
          50%      { transform: scale(1.1); }
        }
        .wl-empty h2 {
          font-family: 'Syne', sans-serif;
          font-size: 1.8rem;
          font-weight: 800;
          color: #111827;
          margin-bottom: 0.75rem;
        }
        .wl-empty p { color: #6b7280; font-size: 1rem; margin-bottom: 2rem; max-width: 380px; margin-left: auto; margin-right: auto; }
        .empty-actions { display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap; }
        .btn-browse {
          background: #111827;
          color: #ffffff;
          text-decoration: none;
          padding: 0.8rem 2rem;
          border-radius: 50px;
          font-weight: 700;
          font-size: 0.9rem;
          transition: all 0.2s;
          box-shadow: 0 4px 14px rgba(17,24,39,0.18);
        }
        .btn-browse:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(17,24,39,0.22); }
        .btn-browse-outline {
          background: white;
          color: #111827;
          text-decoration: none;
          padding: 0.8rem 2rem;
          border-radius: 50px;
          font-weight: 700;
          font-size: 0.9rem;
          border: 2px solid #d1d5db;
          transition: all 0.2s;
        }
        .btn-browse-outline:hover { border-color: #D4AF37; background: #f9fafb; }

        /* ── GRID ── */
        .wl-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
          gap: 1.5rem;
        }

        /* ── CARD ── */
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(20px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* Remove btn */

        /* Image */
        @keyframes heartbeat {
          0%,100% { transform: scale(1); }
          15%      { transform: scale(1.2); }
          30%      { transform: scale(1); }
          45%      { transform: scale(1.1); }
        }

        /* Card body */

        /* Actions */
        .wl-btn-cart:disabled,

        /* ── CART CTA BANNER ── */
        .wl-cart-cta {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          background: #1f2937;
          padding: 1rem 2rem;
          z-index: 200;
          box-shadow: 0 -4px 20px rgba(0,0,0,0.2);
        }
        .cta-inner {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          color: white;
          font-weight: 600;
          font-size: 0.95rem;
        }
        .cta-checkout {
          background: #111827;
          color: #ffffff;
          border: none;
          padding: 0.75rem 2rem;
          border-radius: 50px;
          font-weight: 800;
          font-size: 0.9rem;
          cursor: pointer;
          font-family: 'Mulish', sans-serif;
          transition: all 0.2s;
          white-space: nowrap;
          box-shadow: 0 4px 14px rgba(17,24,39,0.22);
        }
        .cta-checkout:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(17,24,39,0.22); }

        /* ── RESPONSIVE ── */
        @media (max-width: 768px) {
          .wl-hero-title { font-size: 2rem; }
          .wl-hero-inner { flex-direction: column; align-items: flex-start; }
          .wl-grid { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
          .cta-inner { flex-direction: column; text-align: center; }
          .cta-checkout { width: 100%; }
        }
        @media (max-width: 480px) {
          .wl-grid { grid-template-columns: 1fr; }
          .wl-nav-inner { padding: 0 1rem; }
          .wl-content { padding: 0 1rem; }
        }
      `}</style>
    </>
  );
}