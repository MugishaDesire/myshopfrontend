import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Icon from "../Icon.jsx";
import NavMenu from "./NavMenu.jsx";
import useSiteState from "../../hooks/useSiteState.js";
import { PAGES } from "./menuData.js";
import "./site-header.css";

/*
  The one header used on Home, About, Services and Contact.
  It works on its own. The home page passes extra props so search, categories, filters
  and the cart drawer act in place instead of opening another page.
*/
export default function SiteHeader({
  user: userProp, cartCount: cartCountProp, cartTotal: cartTotalProp, wishlistCount: wishlistCountProp,
  search, setSearch, onSearchSubmit, onOpenCart,
  selectedCategory, onSelectCategory, onOpenFilters, hasActiveFilters,
}) {
  const site = useSiteState();
  const navigate = useNavigate();
  const [localSearch, setLocalSearch] = useState("");

  const user = userProp ?? site.user;
  const cartCount = cartCountProp ?? site.cartCount;
  const cartTotal = Number(cartTotalProp ?? site.cartTotal).toFixed(2);
  const wishlistCount = wishlistCountProp ?? site.wishlistCount;

  const controlled = typeof setSearch === "function";
  const query = controlled ? search : localSearch;
  const setQuery = controlled ? setSearch : setLocalSearch;

  const submitSearch = (e) => {
    e.preventDefault();
    if (onSearchSubmit) return onSearchSubmit();
    navigate(query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : "/");
  };

  const accountPath = user ? "/userdashboard" : "/ulogin";
  const accountName = user ? (user.fullname || user.name || "Account") : "Sign In/Up";

  const cartContent = (
    <>
      <Icon name="cart" /><span>{cartCount > 0 ? `$${cartTotal}` : "Cart"}</span>
      {cartCount > 0 && <em>{cartCount}</em>}
    </>
  );

  return (
    <header className="ms-header">
      <div className="ms-container ms-header-top">
        <Link to="/" className="ms-logo">
          <span className="ms-logo-mark">🛍️</span>
          <span><b>MyShop</b><small>Shop Smart, Live Better</small></span>
        </Link>

        <form className="ms-search" onSubmit={submitSearch}>
          <input value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for products..." aria-label="Search products" />
          {query && <button type="button" className="ms-search-clear" onClick={() => setQuery("")}>✕</button>}
          <button type="submit" className="ms-search-btn" aria-label="Search"><Icon name="search" size={20} /></button>
        </form>

        <nav className="ms-header-actions">
          <Link to={accountPath}><Icon name="user" /><span>{accountName}</span></Link>
          <Link to="/wishlist">
            <Icon name="heart" /><span>Wishlist</span>
            {wishlistCount > 0 && <em>{wishlistCount}</em>}
          </Link>
          {onOpenCart
            ? <button type="button" onClick={onOpenCart}>{cartContent}</button>
            : <Link to="/cart">{cartContent}</Link>}
        </nav>
      </div>

      <div className="ms-container">
        <div className="ms-navbar">
          <NavMenu
            user={user} cartCount={cartCount} wishlistCount={wishlistCount}
            selectedCategory={selectedCategory} onSelectCategory={onSelectCategory}
            onOpenFilters={onOpenFilters} hasActiveFilters={hasActiveFilters}
          />
          <div className="ms-nav-links">
            {PAGES.map((p) => (
              <NavLink key={p.to} to={p.to} end className={({ isActive }) => (isActive ? "active" : "")}>
                <Icon name={p.icon} size={16} /> {p.label}
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
