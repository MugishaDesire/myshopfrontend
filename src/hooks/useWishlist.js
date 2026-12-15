import { useState } from "react";
import { readStorage } from "../utils/storage.js";

export default function useWishlist() {
  const [wishlist, setWishlist] = useState(() => readStorage("wishlist", []));

  const save = (items) => {
    localStorage.setItem("wishlist", JSON.stringify(items));
    setWishlist(items);
    window.dispatchEvent(new Event("wishlistUpdated"));
  };

  const isWishlisted = (id) => wishlist.some((w) => w.id === id);
  const removeFromWishlist = (id) => save(readStorage("wishlist", []).filter((w) => w.id !== id));
  const clearWishlist = () => save([]);
  const toggleWishlist = (product) => {
    if (isWishlisted(product.id)) return removeFromWishlist(product.id);
    save([...readStorage("wishlist", []), { ...product, price: parseFloat(product.price) || 0 }]);
  };

  return { wishlist, isWishlisted, toggleWishlist, removeFromWishlist, clearWishlist };
}
