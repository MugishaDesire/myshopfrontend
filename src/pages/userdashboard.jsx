import { useEffect, useState, useMemo, useRef } from "react";
import usePagination from "../hooks/usePagination.js";
import Pagination from "../components/Pagination.jsx";
import useCart from "../hooks/useCart.js";
import useWishlist from "../hooks/useWishlist.js";
import useCheckout from "../hooks/useCheckout.js";
import useMyOrders from "../hooks/useMyOrders.js";
import Icon from "../components/Icon.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import ProductModal from "../components/product/ProductModal.jsx";
import { getInitials } from "../utils/storage.js";
import { getStatusColor } from "../utils/orders.js";
import { CATEGORIES, CAT_ICONS, SORT_OPTIONS, countByCategory, filterProducts } from "../utils/product.js";
import { Link, useNavigate, useLocation } from "react-router-dom";

const NAV_ITEMS = [
  { key: "overview",  label: "Home",     icon: "home" },
  { key: "shop",      label: "Shop",     icon: "bag" },
  { key: "my-orders", label: "Orders",   icon: "box" },
  { key: "activity",  label: "Activity", icon: "clock" },
  { key: "account",   label: "Account",  icon: "user" },
];

export default function UserDashboard() {
  const { user, products, orders: groupedOrders, loading, error } = useMyOrders();
  const { cart, count: totalItemsInCart, total, addToCart: addItem, removeItem, clearCart: emptyCart, quantityOf } = useCart();
  const { wishlist, isWishlisted, toggleWishlist } = useWishlist();
  const { buyNow, checkout } = useCheckout();
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("default");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [priceRange, setPriceRange] = useState([0, 5000]);
  const [sidebarOpen, setSidebarOpen] = useState(false); // price filter panel
  const [selectedProduct, setSelectedProduct] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  // ── Left menu: hidden by default on larger screens ─────────
  // (keep these hooks above the "if (loading) return" below)
  const [hovered, setHovered] = useState(false); // cursor is near the menu
  const [pinned,  setPinned]  = useState(false); // toggle button keeps it open
  const menuOpen = hovered || pinned;
  const closeTimer = useRef(null);

  const showMenu = (e) => {
    if (e.pointerType !== "mouse") return; // touch screens use the button only
    clearTimeout(closeTimer.current);
    setHovered(true);
  };

  const hideMenu = (e) => {
    if (e.pointerType !== "mouse") return;
    // small delay so it doesn't flicker if the cursor slips out for a moment
    closeTimer.current = setTimeout(() => setHovered(false), 300);
  };

  const closeMenu = () => { setPinned(false); setHovered(false); };

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const stats = useMemo(() => {
    const totalSpent = groupedOrders.reduce((s, o) => s + o.totalAmount, 0);
    const pendingOrders = groupedOrders.filter((o) => o.status !== "Delivered" && o.status !== "Paid").length;
    const totalItems = groupedOrders.reduce((s, o) => s + o.totalItems, 0);
    return { totalOrders: groupedOrders.length, totalSpent, pendingOrders, totalItems };
  }, [groupedOrders]);

 // ── Single consolidated redirect handler ──────────────────────────────────
useEffect(() => {
  if (loading) return;

  // 1. Google OAuth callback — reads appState from URL
  const params = new URLSearchParams(window.location.search);
  const appState = params.get("appState");

  if (appState) {
    window.history.replaceState({}, "", "/userdashboard");
    localStorage.removeItem("redirectAfterLogin");

    const currentUser = (() => {
      try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
    })();

    if (appState === "checkout") {
      const savedCart = (() => {
        try { return JSON.parse(localStorage.getItem("shoppingCart") || "[]"); } catch { return []; }
      })();
      if (savedCart.length > 0) {
        navigate("/checkout", { state: { cart: savedCart, user: currentUser }, replace: true });
        return;
      }
    } else if (appState.startsWith("order/")) {
      const product = (() => {
        try {
          const raw = localStorage.getItem("buyNowProduct");
          return raw ? JSON.parse(raw) : null;
        } catch { return null; }
      })();
      if (product) {
        localStorage.removeItem("buyNowProduct");
        navigate(`/${appState}`, { state: { product, user: currentUser }, replace: true });
        return;
      }
    }
  }

  // 2. location.state pendingRedirect (normal email/password login)
  const state = location.state || {};
  const { pendingRedirect, pendingCart, pendingProduct, loggedInUser } = state;
  if (!pendingRedirect) return;

  window.history.replaceState({}, document.title);
  const currentUser = loggedInUser || (() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  })();

  if (pendingRedirect === "checkout") {
    const cartToUse = pendingCart?.length > 0
      ? pendingCart
      : (() => { try { return JSON.parse(localStorage.getItem("shoppingCart") || "[]"); } catch { return []; } })();
    if (cartToUse.length > 0) {
      navigate("/checkout", { state: { cart: cartToUse, user: currentUser }, replace: true });
    }
  } else if (pendingRedirect.startsWith("order/") && pendingProduct) {
    navigate(`/${pendingRedirect}`, { state: { product: pendingProduct, user: currentUser }, replace: true });
  }
}, [loading]); // fires once when loading flips false

  // ── Helpers ───────────────────────────────────────────────────────────────
  const addToCart = (product) => { addItem(product); notify(`✅ ${product.name} added to cart!`); };
  const removeFromCart = (id) => { removeItem(id); notify("Item removed", "info"); };
  const clearCart = () => { if (window.confirm("Clear your cart?")) emptyCart(); };

  const notify = (message, type = "success") => {
    const el = document.createElement("div");
    el.className = `ud-notif ${type}`; el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add("show"), 100);
    setTimeout(() => { el.classList.remove("show"); setTimeout(() => document.body.removeChild(el), 300); }, 3000);
  };

  const handleLogout = () => { localStorage.removeItem("user"); window.location.href = "/ulogin"; };
  const cartTotal = total.toFixed(2);
  const filteredProducts = filterProducts(products, { search, category: selectedCategory, priceRange, sortBy });
  const productsPager = usePagination(filteredProducts, 10, `${search}|${selectedCategory}|${priceRange}|${sortBy}`);
  const ordersPager = usePagination(groupedOrders);

  if (loading) return (
    <div className="ud-loading">
      <div className="ud-spinner" />
      <p>Loading your dashboard...</p>
      <style>{`
        .ud-loading { min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:16px; background:#f3f4f6; color:#6b7280; font-family:'DM Sans',sans-serif; }
        .ud-spinner { width:44px; height:44px; border:4px solid #e5e7eb; border-top-color:#111827; border-radius:50%; animation:spin .8s linear infinite; }
        @keyframes spin { to { transform:rotate(360deg); } }
      `}</style>
    </div>
  );

  // ── Display values ────────────────────────────────────────────────────────
  const firstName = user?.fullname?.split(" ")[0] || user?.name?.split(" ")[0] || user?.email?.split("@")[0] || "there";
  const latestOrder = groupedOrders[0];
  const hasFilters = selectedCategory !== "All" || priceRange[0] > 0 || priceRange[1] < 5000 || search;
  const clearFilters = () => { setSelectedCategory("All"); setPriceRange([0, 5000]); setSearch(""); setSortBy("default"); };
  const goTo = (tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // on tablets the menu covers the page, so close it after choosing
    if (window.matchMedia("(max-width:900px)").matches) closeMenu();
  };
  // A small progress bar: Placed → Paid → On the way → Delivered
  const renderTracker = (status = "") => {
    const current = { pending: 0, paid: 1, assigned: 2, shipped: 2, delivered: 3 }[status.toLowerCase()] ?? 0;
    return (
      <ol className="ud-tracker">
        {["Placed", "Paid", "On the way", "Delivered"].map((label, i) => (
          <li key={label} className={i <= current ? "done" : ""} aria-current={i === current ? "step" : undefined}>
            <i>{i <= current ? "✓" : i + 1}</i><span>{label}</span>
          </li>
        ))}
      </ol>
    );
  };

  const renderStatus = (status) => {
    const c = getStatusColor(status);
    return <span className="ud-status" style={{ background: c.bg, color: c.text }}>{status || "Pending"}</span>;
  };

  return (
    <>
      <div className={`ud-root ${totalItemsInCart > 0 ? "has-cart" : ""} ${pinned ? "pinned" : ""}`}>

        {/* ── SIDEBAR (becomes a bottom bar on phones) ── */}
        {menuOpen && <div className="ud-backdrop" onClick={closeMenu} />}
        <div className={`ud-dock ${menuOpen ? "open" : ""}`} onPointerEnter={showMenu} onPointerLeave={hideMenu}>
        <aside className="ud-side" id="user-menu">
          <Link to="/" className="ud-brand">
            <span className="ud-brand-logo"><Icon name="bag" size={22} /></span>
            <span><strong>MyShop</strong><small>Shop Smart, Live Better</small></span>
          </Link>
          <nav className="ud-menu">
            {NAV_ITEMS.map((item) => (
              <button key={item.key} className={`ud-menu-btn ${activeTab === item.key ? "active" : ""}`} onClick={() => goTo(item.key)}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {item.key === "my-orders" && groupedOrders.length > 0 && <em>{groupedOrders.length}</em>}
              </button>
            ))}
          </nav>
          <button className="ud-menu-btn ud-side-logout" onClick={handleLogout}><Icon name="logout" /><span>Sign Out</span></button>
        </aside>

          {/* invisible strip: makes "near the edge" count as hovering */}
          <div className="ud-hover-zone" />

          <button
            className="ud-toggle"
            onClick={() => (pinned ? closeMenu() : setPinned(true))}
            aria-label={pinned ? "Hide menu" : "Keep menu open"}
            aria-pressed={pinned}
            aria-controls="user-menu"
            title={pinned ? "Hide menu" : "Keep menu open"}
          >
            {pinned ? "‹" : menuOpen ? "📌" : "›"}
          </button>
        </div>

        <div className="ud-main">
          {/* ── TOP BAR ── */}
          <header className="ud-top">
            <Link to="/" className="ud-top-brand">🛍️ MyShop</Link>
            <h1>{NAV_ITEMS.find((n) => n.key === activeTab)?.label}</h1>
            <div className="ud-top-actions">
              <Link to="/wishlist" className="ud-icon-btn" aria-label="Wishlist">
                <Icon name="heart" />{wishlist.length > 0 && <em>{wishlist.length}</em>}
              </Link>
              <button className="ud-user" onClick={() => goTo("account")}>
                <span className="ud-avatar">{getInitials(user)}</span>
                <span className="ud-user-name">{firstName}</span>
              </button>
            </div>
          </header>

          <main className="ud-content">
            {error && <div className="ud-error" role="alert">⚠️ {error}</div>}

            {/* ── OVERVIEW ── */}
            {activeTab === "overview" && (
              <>
                <section className="ud-hero">
                  <div>
                    <h2>Welcome back, {firstName}! </h2>
                    <p>Track your orders and discover new products.</p>
                  </div>
                  <button onClick={() => goTo("shop")}>Start Shopping →</button>
                </section>

                <div className="ud-stats">
                  {[
                    { icon: "box",   tone: "violet", value: stats.totalOrders,                  label: "Total Orders" },
                    { icon: "money", tone: "green",  value: `$${stats.totalSpent.toFixed(2)}`,  label: "Total Spent" },
                    { icon: "clock", tone: "amber",  value: stats.pendingOrders,                label: "Pending Orders" },
                    { icon: "bag",   tone: "blue",   value: stats.totalItems,                   label: "Items Purchased" },
                  ].map((s) => (
                    <div key={s.label} className="ud-stat">
                      <span className={`ud-stat-icon ${s.tone}`}><Icon name={s.icon} size={22} /></span>
                      <div><strong>{s.value}</strong><small>{s.label}</small></div>
                    </div>
                  ))}
                </div>

                {latestOrder && (
                  <section className="ud-card">
                    <div className="ud-card-head">
                      <div><h3>Latest Order #{latestOrder.id}</h3><small>{latestOrder.items.map((i) => i.productName).join(", ")}</small></div>
                      <strong className="ud-money">${latestOrder.totalAmount.toFixed(2)}</strong>
                    </div>
                    {renderTracker(latestOrder.status)}
                  </section>
                )}

                <div className="ud-two-col">
                  <section className="ud-card">
                    <div className="ud-card-head">
                      <h3>Recent Orders</h3>
                      <button className="ud-link" onClick={() => goTo("my-orders")}>View All →</button>
                    </div>
                    {groupedOrders.length === 0 && <p className="ud-muted">Your orders will appear here.</p>}
                    {groupedOrders.slice(0, 3).map((o) => (
                      <div key={o.id} className="ud-row">
                        <div className="ud-row-info">
                          <strong>{o.items.map((i) => i.productName).join(", ")}</strong>
                          <small>{o.created_at ? new Date(o.created_at).toLocaleDateString() : "N/A"}</small>
                        </div>
                        <div className="ud-row-end">
                          <span className="ud-money">${o.totalAmount.toFixed(2)}</span>
                          {renderStatus(o.status)}
                        </div>
                      </div>
                    ))}
                  </section>

                  <section className="ud-card">
                    <div className="ud-card-head"><h3>Quick Actions</h3></div>
                    <div className="ud-quick">
                      <button onClick={() => goTo("shop")}><Icon name="bag" />Continue Shopping</button>
                      <button onClick={() => goTo("my-orders")}><Icon name="box" />Track Orders</button>
                      <Link to="/wishlist"><Icon name="heart" />Wishlist</Link>
                      <Link to="/profile"><Icon name="user" />Settings</Link>
                    </div>
                  </section>
                </div>
              </>
            )}

            {/* ── SHOP ── */}
            {activeTab === "shop" && (
              <>
                <div className="ud-toolbar">
                  <label className="ud-search">
                    <Icon name="search" size={18} />
                    <input type="text" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
                    {search && <button onClick={() => setSearch("")} aria-label="Clear search">✕</button>}
                  </label>
                  <button className={`ud-tool ${sidebarOpen ? "active" : ""}`} onClick={() => setSidebarOpen((o) => !o)} aria-expanded={sidebarOpen}>
                    <Icon name="filter" size={18} /> Price
                  </button>
                  <select className="ud-tool" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort by">
                    {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>

                <div className="ud-chips">
                  {CATEGORIES.map((cat) => (
                    <button key={cat} className={selectedCategory === cat ? "active" : ""} onClick={() => setSelectedCategory(cat)}>
                      {CAT_ICONS[cat]} {cat}
                      <em>{countByCategory(products, cat)}</em>
                    </button>
                  ))}
                </div>

                {sidebarOpen && (
                  <div className="ud-card ud-price-panel">
                    <div className="ud-card-head">
                      <h3>${priceRange[0].toLocaleString()} — ${priceRange[1].toLocaleString()}</h3>
                      <button className="ud-link" onClick={() => setPriceRange([0, 5000])}>Reset Price</button>
                    </div>
                    <div className="ud-range-wrap">
                      <input type="range" min={0} max={5000} step={50} value={priceRange[0]} aria-label="Minimum price" className="ud-range"
                        onChange={(e) => setPriceRange([Math.min(Number(e.target.value), priceRange[1] - 50), priceRange[1]])} />
                      <input type="range" min={0} max={5000} step={50} value={priceRange[1]} aria-label="Maximum price" className="ud-range"
                        onChange={(e) => setPriceRange([priceRange[0], Math.max(Number(e.target.value), priceRange[0] + 50)])} />
                    </div>
                  </div>
                )}

                <div className="ud-result-line">
                  <span>{filteredProducts.length} of {products.length} products</span>
                  {hasFilters && <button className="ud-link" onClick={clearFilters}>✕ Clear all filters</button>}
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="ud-empty">
                    <span>📦</span>
                    <h3>No products found</h3>
                    <p>{search ? `No results for "${search}"` : "Try adjusting your filters."}</p>
                    <button className="ud-primary" onClick={clearFilters}>Clear Filters</button>
                  </div>
                ) : (
                  <div className="ud-grid">
                    {productsPager.pageItems.map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        cartQty={quantityOf(p.id)}
                        wishlisted={isWishlisted(p.id)}
                        onOpen={setSelectedProduct}
                        onAddToCart={addToCart}
                        onBuyNow={buyNow}
                        onToggleWishlist={toggleWishlist}
                        onRemoveFromCart={removeFromCart}
                      />
                    ))}
                    <Pagination pagination={productsPager} label="products" />
                  </div>
                )}
              </>
            )}

            {/* ── MY ORDERS ── */}
            {activeTab === "my-orders" && (
              groupedOrders.length === 0 ? (
                <div className="ud-empty">
                  <span>📋</span>
                  <h3>No orders yet</h3>
                  <p>Your order history will appear here once you place an order.</p>
                  <button className="ud-primary" onClick={() => goTo("shop")}>Start Shopping →</button>
                </div>
              ) : (
                <>
                  <div className="ud-result-line">
                    <span>{groupedOrders.length} order{groupedOrders.length !== 1 ? "s" : ""}</span>
                    <Link to="/myorders" className="ud-link">Open full orders page →</Link>
                  </div>
                  {ordersPager.pageItems.map((o) => (
                    <section key={o.id} className="ud-card">
                      <div className="ud-card-head">
                        <div>
                          <h3>Order #{o.id}</h3>
                          <small>{o.created_at ? new Date(o.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "N/A"}</small>
                        </div>
                        {renderStatus(o.status)}
                      </div>
                      {renderTracker(o.status)}
                      {o.items.map((item) => (
                        <div key={item.id} className="ud-row">
                          <div className="ud-row-info"><strong>{item.productName}</strong><small>{item.qty} × ${item.price.toFixed(2)}</small></div>
                          <span className="ud-money">${item.subtotal.toFixed(2)}</span>
                        </div>
                      ))}
                      <div className="ud-order-foot">
                        <span>📍 {o.location || "N/A"}</span>
                        <span>Total: <strong>${o.totalAmount.toFixed(2)}</strong></span>
                      </div>
                    </section>
                  ))}
                  <Pagination pagination={ordersPager} label="orders" />
                </>
              )
            )}

            {/* ── ACTIVITY ── */}
            {activeTab === "activity" && (
              <section className="ud-card">
                <div className="ud-card-head"><h3>Recent Activity</h3></div>
                {groupedOrders.length === 0 && <p className="ud-muted">No activity yet.</p>}
                {groupedOrders.slice(0, 5).map((order) => (
                  <div key={order.id} className="ud-row">
                    <span className="ud-activity-icon">{order.status === "Delivered" ? "✅" : order.status === "Paid" ? "💳" : order.status === "Assigned" ? "🚚" : "⏳"}</span>
                    <div className="ud-row-info">
                      <strong>{order.items.map((i) => i.productName).join(", ")}</strong>
                      <small>{order.status || "Pending"} · {order.created_at ? new Date(order.created_at).toLocaleDateString() : ""}</small>
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* ── ACCOUNT ── */}
            {activeTab === "account" && (
              <>
                <div className="ud-account">
                  <section className="ud-card">
                    <div className="ud-card-head"><h3>Personal Details</h3><Link to="/profile" className="ud-link">Edit</Link></div>
                    <dl>
                      <dt>Name</dt><dd>{user?.fullname || user?.name || "N/A"}</dd>
                      <dt>Email</dt><dd>{user?.email || "N/A"}</dd>
                      <dt>Phone</dt><dd>{user?.phonenumber || user?.phone || "N/A"}</dd>
                    </dl>
                  </section>
                  <section className="ud-card">
                    <div className="ud-card-head"><h3>Shipping Address</h3><Link to="/profile" className="ud-link">Edit</Link></div>
                    {user?.address || user?.city || user?.country
                      ? [user.address, user.city, user.country].filter(Boolean).map((line) => <p key={line}>{line}</p>)
                      : <p className="ud-muted">No address added yet.</p>}
                  </section>
                </div>
                <div className="ud-account-links">
                  <Link to="/wishlist"><Icon name="heart" />Wishlist</Link>
                  <Link to="/profile"><Icon name="user" />Profile Settings</Link>
                  <button onClick={handleLogout}><Icon name="logout" />Sign Out</button>
                </div>
              </>
            )}
          </main>
        </div>

        {/* ── FLOATING CART ── */}
        {totalItemsInCart > 0 && (
          <div className="ud-cartbar">
            <div className="ud-cartbar-info">
              <span>🛒 {totalItemsInCart} item{totalItemsInCart !== 1 ? "s" : ""}</span>
              <strong>${cartTotal}</strong>
            </div>
            <button className="ud-cartbar-clear" onClick={clearCart}>Clear</button>
            <button className="ud-cartbar-go" onClick={() => checkout(cart)}>Checkout →</button>
          </div>
        )}
      </div>

      {/* ── PRODUCT VIEW ── */}
      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          cartQty={quantityOf(selectedProduct.id)}
          wishlisted={isWishlisted(selectedProduct.id)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onBuyNow={buyNow}
          onToggleWishlist={toggleWishlist}
        />
      )}

      <style>{STYLES}</style>
    </>
  );
}

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');

  *, *::before, *::after { box-sizing:border-box; margin:0; padding:0; }
  .ud-root, .ud-notif { font-family:'DM Sans',sans-serif; color:#111827; }
  .ud-root button, .ud-root input, .ud-root select { font-family:inherit; }
  .ud-root button { cursor:pointer; }
  .ud-root a { text-decoration:none; color:inherit; }
  .ud-root button:focus-visible, .ud-root a:focus-visible { outline:3px solid #d1d5db; outline-offset:2px; }

  /* Layout */
  .ud-root { display:flex; min-height:100vh; background:#f3f4f6; }
  .ud-side { width:232px; height:100vh; height:100dvh; overflow-y:auto; display:flex; flex-direction:column; gap:24px; padding:20px 12px; background:#1f2937; color:#e5e7eb; }
  .ud-root .ud-brand { display:flex; align-items:center; gap:10px; padding:0 8px; color:white; }
  .ud-brand-logo { width:42px; height:42px; border-radius:12px; display:grid; place-items:center; background:#374151; }
  .ud-brand strong { display:block; font-size:20px; }
  .ud-brand small { font-size:10px; opacity:.75; }
  .ud-menu { display:flex; flex-direction:column; gap:4px; }
  .ud-menu-btn { display:flex; align-items:center; gap:14px; width:100%; padding:13px 16px; border:none; border-radius:12px; background:none; color:#e5e7eb; font-size:14px; font-weight:600; text-align:left; }
  .ud-menu-btn:hover { background:rgba(255,255,255,.08); }
  .ud-menu-btn.active { background:#111827; color:#ffffff; box-shadow:inset 3px 0 0 #D4AF37; }
  .ud-menu-btn em { margin-left:auto; font-style:normal; font-size:11px; background:rgba(255,255,255,.18); border-radius:20px; padding:1px 8px; }
  .ud-side-logout { margin-top:auto; }

  .ud-main { flex:1; min-width:0; }
  .ud-top { position:sticky; top:0; z-index:20; display:flex; align-items:center; gap:12px; padding:12px 24px; background:rgba(247,247,248,.95); border-bottom:1px solid #e5e7eb; }
  .ud-top h1 { font-size:20px; }
  .ud-root .ud-top-brand { display:none; font-weight:800; font-size:18px; }
  .ud-top-actions { margin-left:auto; display:flex; align-items:center; gap:12px; }
  .ud-icon-btn { position:relative; display:grid; place-items:center; width:40px; height:40px; border-radius:50%; background:white; border:1px solid #e5e7eb; }
  .ud-icon-btn em { position:absolute; top:-4px; right:-4px; min-width:18px; padding:0 4px; border-radius:20px; background:#e11d48; color:white; font-size:11px; font-style:normal; font-weight:700; line-height:18px; text-align:center; }
  .ud-user { display:flex; align-items:center; gap:8px; border:none; background:none; font-weight:700; color:#111827; }
  .ud-avatar { width:40px; height:40px; border-radius:50%; display:grid; place-items:center; color:#ffffff; font-size:14px; background:#374151; }
  .ud-content { max-width:1280px; margin:0 auto; padding:24px; }
  .has-cart .ud-content { padding-bottom:110px; }

  /* Shared pieces */
  .ud-card { background:white; border:1px solid #e5e7eb; border-radius:16px; padding:20px; margin-bottom:20px; min-width:0; box-shadow:0 4px 16px rgba(17,24,39,.05); }
  .ud-card-head { display:flex; justify-content:space-between; align-items:center; gap:12px; margin-bottom:14px; }
  .ud-card-head > div { min-width:0; }
  .ud-card h3 { font-size:17px; }
  .ud-card small, .ud-muted { display:block; color:#6b7280; font-size:13px; }
  .ud-root .ud-link { background:none; border:none; color:#111827; font-weight:700; font-size:14px; white-space:nowrap; }
  .ud-money { color:#111827; font-weight:800; white-space:nowrap; }
  .ud-row { display:flex; align-items:center; gap:12px; padding:12px 0; border-top:1px solid #f3f4f6; }
  .ud-row-info { flex:1; min-width:0; }
  .ud-row-info strong { display:block; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .ud-row-end { display:flex; flex-direction:column; align-items:flex-end; gap:4px; }
  .ud-status { padding:4px 12px; border-radius:20px; font-size:12px; font-weight:700; white-space:nowrap; }
  .ud-primary, .ud-secondary { width:100%; padding:11px 14px; border-radius:10px; border:2px solid #111827; font-weight:700; font-size:13px; white-space:nowrap; }
  .ud-primary { background:#111827; color:#ffffff; }
  .ud-primary:hover:not(:disabled) { background:#111827; }
  .ud-secondary { background:white; color:#111827; }
  .ud-secondary:hover:not(:disabled) { background:#f3f4f6; }
  .ud-root .ud-primary:disabled, .ud-root .ud-secondary:disabled { background:#e5e7eb; border-color:#e5e7eb; color:#6b7280; cursor:not-allowed; }
  .ud-error { background:#fee2e2; color:#991b1b; padding:14px 18px; border-radius:12px; margin-bottom:16px; }
  .ud-empty { text-align:center; padding:60px 20px; background:white; border:2px dashed #e5e7eb; border-radius:16px; }
  .ud-empty > span { font-size:48px; }
  .ud-empty p { color:#6b7280; margin:6px 0 18px; }
  .ud-empty .ud-primary { width:auto; }

  /* Overview */
  .ud-hero { display:flex; justify-content:space-between; align-items:center; gap:20px; flex-wrap:wrap; padding:28px; margin-bottom:20px; border-radius:20px; color:white; background:#111827; }
  .ud-hero h2 { font-size:26px; }
  .ud-hero p { opacity:.85; margin-top:4px; }
  .ud-hero button { background:white; color:#111827; border:none; border-radius:30px; padding:12px 22px; font-weight:800; }
  .ud-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-bottom:20px; }
  .ud-stat { display:flex; align-items:center; gap:12px; padding:16px; background:white; border:1px solid #e5e7eb; border-radius:16px; min-width:0; }
  .ud-stat strong { display:block; font-size:22px; overflow-wrap:anywhere; }
  .ud-stat small { color:#6b7280; font-size:13px; }
  .ud-stat-icon { width:44px; height:44px; flex-shrink:0; border-radius:12px; display:grid; place-items:center; }
  .violet { background:#f3f4f6; color:#111827; }
  .green  { background:#dcfce7; color:#166534; }
  .amber  { background:#f3f4f6; color:#111827; }
  .blue   { background:#e5e7eb; color:#111827; }
  .ud-two-col { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1fr); gap:20px; align-items:start; }
  .ud-quick { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .ud-quick > * { display:flex; flex-direction:column; align-items:center; gap:8px; padding:18px 8px; border-radius:12px; border:1px solid #e5e7eb; background:#f9fafb; color:#111827; font-size:13px; font-weight:700; text-align:center; }
  .ud-quick > *:hover { border-color:#111827; color:#111827; }

  /* Order tracker */
  .ud-tracker { list-style:none; display:grid; grid-template-columns:repeat(4,1fr); margin:6px 0 14px; }
  .ud-tracker li { position:relative; display:flex; flex-direction:column; align-items:center; gap:6px; font-size:12px; color:#6b7280; text-align:center; }
  .ud-tracker li::before { content:""; position:absolute; top:12px; right:50%; width:100%; height:3px; background:#e5e7eb; }
  .ud-tracker li:first-child::before { display:none; }
  .ud-tracker li.done::before { background:#111827; }
  .ud-tracker i { position:relative; z-index:1; width:27px; height:27px; border-radius:50%; display:grid; place-items:center; background:#e5e7eb; font-style:normal; font-weight:700; }
  .ud-tracker li.done { color:#111827; font-weight:700; }
  .ud-tracker li.done i { background:#111827; color:#ffffff; }
  .ud-order-foot { display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; padding-top:14px; border-top:1px solid #f3f4f6; font-size:14px; color:#6b7280; }
  .ud-order-foot strong { color:#111827; font-size:18px; }

  /* Shop */
  .ud-toolbar { display:flex; gap:10px; margin-bottom:14px; flex-wrap:wrap; }
  .ud-search { flex:1; min-width:220px; display:flex; align-items:center; gap:10px; padding:0 16px; background:white; border:1.5px solid #e5e7eb; border-radius:12px; color:#6b7280; }
  .ud-search:focus-within { border-color:#D4AF37; box-shadow:0 0 0 3px rgba(212,175,55,.12); }
  .ud-search input { flex:1; min-width:0; border:none; outline:none; background:none; padding:12px 0; font-size:16px; }
  .ud-search button { border:none; background:none; color:#6b7280; }
  .ud-tool { display:flex; align-items:center; gap:8px; padding:11px 14px; background:white; border:1.5px solid #e5e7eb; border-radius:12px; font-weight:600; font-size:14px; color:#111827; }
  .ud-tool.active { border-color:#111827; color:#111827; background:#f3f4f6; }
  .ud-chips { display:flex; gap:8px; overflow-x:auto; padding-bottom:6px; margin-bottom:8px; }
  .ud-chips button { flex-shrink:0; display:flex; align-items:center; gap:6px; padding:9px 16px; border-radius:30px; border:1px solid #e5e7eb; background:white; font-weight:600; font-size:13px; color:#111827; }
  .ud-chips button.active { background:#111827; border-color:#111827; color:#ffffff; }
  .ud-chips em { font-style:normal; font-size:11px; opacity:.7; }
  .ud-price-panel { margin:8px 0; }
  .ud-range-wrap { position:relative; height:28px; }
  .ud-range-wrap::before { content:""; position:absolute; left:0; right:0; top:12px; height:4px; border-radius:4px; background:#e5e7eb; }
  .ud-range { position:absolute; left:0; top:4px; width:100%; height:20px; -webkit-appearance:none; appearance:none; background:none; pointer-events:none; }
  .ud-range::-webkit-slider-thumb { -webkit-appearance:none; width:20px; height:20px; border-radius:50%; background:#111827; border:3px solid white; box-shadow:0 2px 8px rgba(17,24,39,0.22); pointer-events:all; cursor:pointer; }
  .ud-range::-moz-range-thumb { width:14px; height:14px; border-radius:50%; background:#111827; border:3px solid white; pointer-events:all; cursor:pointer; }
  .ud-result-line { display:flex; justify-content:space-between; align-items:center; gap:10px; margin:8px 0 14px; font-size:13px; color:#6b7280; }
  .ud-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:16px; }

  /* Account */
  .ud-account { display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:20px; }
  .ud-account dl { display:grid; grid-template-columns:70px minmax(0,1fr); gap:10px; font-size:14px; }
  .ud-account dt { color:#6b7280; }
  .ud-account dd { font-weight:600; overflow-wrap:anywhere; }
  .ud-account-links { display:flex; gap:10px; flex-wrap:wrap; }
  .ud-account-links > * { display:flex; align-items:center; gap:8px; padding:12px 18px; border-radius:12px; border:1px solid #e5e7eb; background:white; font-size:14px; font-weight:700; color:#111827; }
  .ud-root .ud-account-links button { color:#dc2626; }

  /* Floating cart */
  .ud-cartbar { position:fixed; z-index:40; bottom:20px; left:50%; transform:translateX(-50%); width:min(520px,calc(100% - 64px)); display:flex; align-items:center; gap:10px; padding:10px 10px 10px 20px; border-radius:16px; background:#1f2937; color:white; box-shadow:0 14px 36px rgba(17,24,39,.35); }
  .ud-cartbar-info { flex:1; display:flex; flex-direction:column; font-size:12px; }
  .ud-cartbar-info strong { font-size:18px; }
  .ud-cartbar button { border:none; border-radius:10px; padding:12px 16px; font-weight:700; }
  .ud-cartbar-clear { background:rgba(255,255,255,.12); color:white; }
  .ud-cartbar-go { background:white; color:#111827; }


  /* Toast messages */
  .ud-notif { position:fixed; top:80px; right:16px; z-index:9999; max-width:calc(100vw - 32px); padding:13px 20px; border-radius:12px; background:white; font-weight:600; box-shadow:0 10px 30px rgba(17,24,39,.18); opacity:0; transform:translateY(-10px); transition:all .3s; }
  .ud-notif.show { opacity:1; transform:none; }
  .ud-notif.success { border-left:4px solid #16a34a; }
  .ud-notif.info { border-left:4px solid #111827; }

  /* Slide-out menu (tablet and desktop) */
  .ud-toggle, .ud-hover-zone, .ud-backdrop { display:none; }
  .ud-main { transition:margin-left .25s; }

  @media (min-width:769px) {
    .ud-dock { position:fixed; top:0; left:0; z-index:50; width:232px; height:100vh; height:100dvh; transform:translateX(-100%); transition:transform .25s; }
    .ud-dock.open { transform:none; }
    .ud-side { transition:visibility .25s; }
    .ud-dock:not(.open) .ud-side { visibility:hidden; }
    .ud-hover-zone { display:block; position:absolute; top:0; left:100%; width:24px; height:100%; }
    .ud-root .ud-toggle { display:block; position:absolute; top:50%; left:100%; transform:translateY(-50%); width:24px; height:64px; border:none; border-radius:0 12px 12px 0; background:#1f2937; color:white; font-size:18px; box-shadow:4px 0 12px rgba(17,24,39,.2); }
    .ud-root .ud-toggle:hover, .ud-root .ud-toggle:focus-visible { background:#111827; outline:2px solid #D4AF37; }
  }
  @media (min-width:769px) and (max-width:900px) {
    .ud-backdrop { display:block; position:fixed; inset:0; z-index:45; background:rgba(0,0,0,.45); }
  }
  @media (min-width:901px) {
    .ud-root.pinned .ud-main { margin-left:232px; }
    .ud-root.pinned .ud-cartbar { left:calc(50% + 116px); width:min(520px,calc(100% - 270px)); }
  }
  @media (hover:none) { .ud-hover-zone { display:none; } }

  /* Tablet */
  @media (max-width:1100px) {
    .ud-stats { grid-template-columns:1fr 1fr; }
    .ud-two-col { grid-template-columns:minmax(0,1fr); gap:0; }
  }

  /* Phone: sidebar turns into a bottom bar */
  @media (max-width:768px) {
    .ud-root { display:block; padding-bottom:70px; }
    .ud-side { position:fixed; z-index:50; top:auto; bottom:0; left:0; width:100%; height:auto; padding:6px; background:#1f2937; }
    .ud-brand, .ud-side-logout { display:none; }
    .ud-root .ud-brand { display:none; }
    .ud-menu { flex-direction:row; }
    .ud-menu-btn { position:relative; flex:1; flex-direction:column; gap:3px; padding:8px 2px; font-size:11px; align-items:center; }
    .ud-menu-btn em { position:absolute; top:2px; right:12%; background:#e11d48; }
    .ud-top { padding:10px 14px; }
    .ud-top h1, .ud-user-name { display:none; }
    .ud-root .ud-top-brand { display:block; }
    .ud-content { padding:14px; }
    .ud-hero { padding:20px; }
    .ud-hero h2 { font-size:21px; }
    .ud-cartbar { left:10px; right:10px; bottom:76px; width:auto; transform:none; }
  }

  @media (max-width:480px) {
    .ud-stats { gap:10px; }
    .ud-stat { flex-direction:column; align-items:flex-start; padding:12px; }
    .ud-grid { grid-template-columns:1fr 1fr; gap:10px; }
    .ud-tool { flex:1; }
  }

  @media (max-width:340px) { .ud-grid { grid-template-columns:1fr; } }
`;