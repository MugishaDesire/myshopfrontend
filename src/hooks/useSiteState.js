import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { getUser, readStorage } from "../utils/storage.js";

// Who is signed in and what is in the cart / wishlist, kept fresh on every page.
// The header and the floating menu both use this.
export default function useSiteState() {
  const { pathname } = useLocation();
  const [state, setState] = useState({ user: null, cartCount: 0, cartTotal: 0, wishlistCount: 0 });

  useEffect(() => {
    const read = () => {
      const cart = readStorage("shoppingCart", []);
      setState({
        user: getUser(),
        cartCount: cart.reduce((sum, i) => sum + (i.quantity || 1), 0),
        cartTotal: cart.reduce((sum, i) => sum + (parseFloat(i.price) || 0) * (i.quantity || 1), 0),
        wishlistCount: readStorage("wishlist", []).length,
      });
    };
    read();
    const events = ["cartUpdated", "wishlistUpdated", "storage", "focus"];
    events.forEach((e) => window.addEventListener(e, read));
    return () => events.forEach((e) => window.removeEventListener(e, read));
  }, [pathname]);

  return state;
}
