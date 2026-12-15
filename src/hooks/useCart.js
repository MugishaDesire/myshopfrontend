import { useEffect, useState } from "react";
import { readStorage } from "../utils/storage.js";

// One place for the shopping cart. It is saved to localStorage on every change.
export default function useCart() {
  // Reading inside useState means the saved cart is there from the first render
  const [cart, setCart] = useState(() => readStorage("shoppingCart", []));

  useEffect(() => {
    localStorage.setItem("shoppingCart", JSON.stringify(cart));
    window.dispatchEvent(new Event("cartUpdated")); // the navbar listens for this
  }, [cart]);

  const addToCart = (product, times = 1) => {
    setCart((prev) =>
      prev.some((i) => i.id === product.id)
        ? prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + times } : i))
        : [...prev, { ...product, price: parseFloat(product.price) || 0, quantity: times }]
    );
  };

  const changeQty = (id, step) =>
    setCart((prev) =>
      prev.map((i) => (i.id === id ? { ...i, quantity: i.quantity + step } : i)).filter((i) => i.quantity > 0)
    );

  const removeItem = (id) => setCart((prev) => prev.filter((i) => i.id !== id));
  const clearCart = () => setCart([]);
  const quantityOf = (id) => cart.find((i) => i.id === id)?.quantity || 0;

  const count = cart.reduce((sum, i) => sum + i.quantity, 0);
  const total = cart.reduce((sum, i) => sum + (parseFloat(i.price) || 0) * i.quantity, 0);

  return { cart, count, total, addToCart, changeQty, removeItem, clearCart, quantityOf };
}
