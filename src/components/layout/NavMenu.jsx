import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Icon from "../Icon.jsx";
import { CATEGORIES, CAT_ICONS } from "../../utils/product.js";
import { PAGES } from "./menuData.js";

/*
  The Menu toggle inside the navigation bar. Everything that is not a main page link lives here:
  pages, categories, filters, cart, wishlist and the account links.
  On the home page the categories and filters act in place; on other pages they open the home page.
*/
export default function NavMenu({
  user, cartCount, wishlistCount,
  selectedCategory, onSelectCategory, onOpenFilters, hasActiveFilters,
}) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const root = useRef(null);
  const close = () => setOpen(false);

  useEffect(close, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    const onOutside = (e) => root.current && !root.current.contains(e.target) && close();
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
    };
  }, [open]);

  const logout = () => {
    localStorage.removeItem("user");
    window.location.href = "/";
  };

  const item = (to, icon, label, badge) => (
    <Link to={to} className={`ms-menu-item ${pathname === to ? "here" : ""}`} onClick={close} tabIndex={open ? 0 : -1}>
      <Icon name={icon} size={18} /> {label}
      {badge > 0 && <em>{badge}</em>}
    </Link>
  );
  const action = (icon, label, onClick, extra = "") => (
    <button type="button" className={`ms-menu-item ${extra}`} tabIndex={open ? 0 : -1}
      onClick={() => { close(); onClick(); }}>
      <Icon name={icon} size={18} /> {label}
    </button>
  );

  return (
    <div className="ms-menu" ref={root}>
      <button type="button" className={`ms-all-btn ${open ? "open" : ""}`} aria-expanded={open}
        aria-controls="ms-menu-panel" onClick={() => setOpen((o) => !o)}>
        <Icon name={open ? "close" : "menu"} /> Menu
        {hasActiveFilters && <i className="ms-dot" />}
      </button>

      <div id="ms-menu-panel" className={`ms-menu-panel ${open ? "open" : ""}`} aria-hidden={!open}>
        <div className="ms-menu-col">
          <h4>Pages</h4>
          {PAGES.map((p) => <span key={p.to}>{item(p.to, p.icon, p.label)}</span>)}
        </div>

        <div className="ms-menu-col">
          <h4>Shop</h4>
          {CATEGORIES.map((cat) => {
            const label = cat === "All" ? "All Products" : cat;
            const active = pathname === "/" && onSelectCategory && selectedCategory === cat;
            return onSelectCategory ? (
              <button type="button" key={cat} className={`ms-menu-item ${active ? "here" : ""}`}
                tabIndex={open ? 0 : -1} onClick={() => { close(); onSelectCategory(cat); }}>
                <span className="ms-menu-emoji">{CAT_ICONS[cat]}</span> {label}
              </button>
            ) : (
              <Link key={cat} to={cat === "All" ? "/" : `/?category=${encodeURIComponent(cat)}`}
                className="ms-menu-item" onClick={close} tabIndex={open ? 0 : -1}>
                <span className="ms-menu-emoji">{CAT_ICONS[cat]}</span> {label}
              </Link>
            );
          })}
          {onOpenFilters
            ? action("filter", "Filters & Sort", onOpenFilters)
            : <Link to="/" state={{ openFilters: true }} className="ms-menu-item" onClick={close} tabIndex={open ? 0 : -1}>
                <Icon name="filter" size={18} /> Filters &amp; Sort
              </Link>}
        </div>

        <div className="ms-menu-col">
          <h4>Cart &amp; Account</h4>
          {item("/cart", "cart", "Cart", cartCount)}
          {item("/wishlist", "heart", "Wishlist", wishlistCount)}
          {user ? (
            <>
              {item("/userdashboard", "chart", "Dashboard")}
              {item("/myorders", "box", "My Orders")}
              {item("/profile", "user", "Profile")}
              {action("logout", "Sign Out", logout, "out")}
            </>
          ) : (
            <>
              {item("/ulogin", "user", "Sign In")}
              {item("/signup", "send", "Create Account")}
            </>
          )}
          <h4 className="ms-menu-sub">Staff</h4>
          {/* {item("/login", "shield", "Admin Login")} */}
          {item("/admin", "chart", "Admin Dashboard")}
          {item("/courier/dashboard", "truck", "Courier Dashboard")}
        </div>
      </div>
    </div>
  );
}