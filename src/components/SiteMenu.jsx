import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Icon from "./Icon.jsx";
import { getUser } from "../utils/storage.js";
import { readStorage } from "../utils/storage.js";
import "../styles/theme.css";
import { HEADER_PAGES } from "./layout/menuData.js";
import "./SiteMenu.css";

const PAGES = [
  { to: "/",         label: "Home",     icon: "home" },
  { to: "/about",    label: "About Us", icon: "user" },
  { to: "/services", label: "Services", icon: "box" },
  { to: "/contact",  label: "Contact",  icon: "send" },
];

/*
  The menu toggle shown on every page.
  - Move the mouse onto the round button: it widens, the bars turn into an X and the menu opens.
  - Move away: it closes after a short pause (so a shaky mouse doesn't close it).
  - Touch screens and keyboards: click / Enter toggles it, Escape closes it.
*/
export default function SiteMenu() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(getUser);
  const [counts, setCounts] = useState({ cart: 0, wishlist: 0 });
  const location = useLocation();
  const closeTimer = useRef(null);
  const root = useRef(null);

  // Cart and wishlist numbers stay up to date from any page
  useEffect(() => {
    const read = () => {
      setUser(getUser());
      setCounts({
        cart: readStorage("shoppingCart", []).reduce((sum, i) => sum + (i.quantity || 1), 0),
        wishlist: readStorage("wishlist", []).length,
      });
    };
    read();
    const events = ["cartUpdated", "wishlistUpdated", "storage", "focus"];
    events.forEach((e) => window.addEventListener(e, read));
    return () => events.forEach((e) => window.removeEventListener(e, read));
  }, [location.pathname]);

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const onOutside = (e) => root.current && !root.current.contains(e.target) && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const openNow = () => { clearTimeout(closeTimer.current); setOpen(true); };
  const closeSoon = () => { closeTimer.current = setTimeout(() => setOpen(false), 250); };

  const logout = () => {
    localStorage.removeItem("user");
    window.location.href = "/";
  };

  const isHere = (to) => location.pathname === to;
  let step = 0; // makes each menu row slide in a moment after the one above it
  const row = () => ({ style: { "--i": step++ } });

  if (HEADER_PAGES.includes(location.pathname)) return null; // these pages have the menu in their header

  return (
    <div ref={root} className={`sm ${open ? "open" : ""}`} onMouseEnter={openNow} onMouseLeave={closeSoon}>
      <nav className="sm-panel" aria-label="Site menu" aria-hidden={!open}>
        <p className="sm-title">Pages</p>
        {PAGES.map((p) => (
          <Link key={p.to} to={p.to} className={`sm-link ${isHere(p.to) ? "here" : ""}`} tabIndex={open ? 0 : -1} {...row()}>
            <Icon name={p.icon} size={18} /> {p.label}
          </Link>
        ))}

        <p className="sm-title">Shopping</p>
        <Link to="/cart" className="sm-link" tabIndex={open ? 0 : -1} {...row()}>
          <Icon name="cart" size={18} /> Cart {counts.cart > 0 && <em>{counts.cart}</em>}
        </Link>
        <Link to="/wishlist" className="sm-link" tabIndex={open ? 0 : -1} {...row()}>
          <Icon name="heart" size={18} /> Wishlist {counts.wishlist > 0 && <em>{counts.wishlist}</em>}
        </Link>

        <p className="sm-title">Account</p>
        {user ? (
          <>
            <Link to="/userdashboard" className="sm-link" tabIndex={open ? 0 : -1} {...row()}><Icon name="chart" size={18} /> Dashboard</Link>
            <Link to="/myorders" className="sm-link" tabIndex={open ? 0 : -1} {...row()}><Icon name="box" size={18} /> My Orders</Link>
            <Link to="/profile" className="sm-link" tabIndex={open ? 0 : -1} {...row()}><Icon name="user" size={18} /> Profile</Link>
            <button type="button" className="sm-link out" onClick={logout} tabIndex={open ? 0 : -1} {...row()}><Icon name="logout" size={18} /> Sign Out</button>
          </>
        ) : (
          <>
            <Link to="/ulogin" className="sm-link" tabIndex={open ? 0 : -1} {...row()}><Icon name="user" size={18} /> Sign In</Link>
            <Link to="/signup" className="sm-link" tabIndex={open ? 0 : -1} {...row()}><Icon name="send" size={18} /> Create Account</Link>
            <Link to="/login" className="sm-link" tabIndex={open ? 0 : -1} {...row()}><Icon name="shield" size={18} /> Admin Login</Link>
          </>
        )}
      </nav>

      <button type="button" className="sm-toggle" aria-label="Menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onFocus={openNow}>
        <span className="sm-bars"><i /><i /><i /></span>
        <span className="sm-label">Menu</span>
      </button>
    </div>
  );
}
