import { useNavigate } from "react-router-dom";
import { getUser } from "../utils/storage.js";

// "Buy now" and "Checkout". Guests are sent to log in first, then brought back.
export default function useCheckout() {
  const navigate = useNavigate();

  const sendToLogin = (destination) => {
    localStorage.setItem("redirectAfterLogin", destination);
    navigate("/ulogin", { state: { from: destination } });
  };

  const buyNow = (product) => {
    const user = getUser();
    if (user) return navigate(`/order/${product.id}`, { state: { product, user } });
    localStorage.setItem("buyNowProduct", JSON.stringify(product));
    sendToLogin(`order/${product.id}`);
  };

  const checkout = (cart) => {
    const user = getUser();
    localStorage.setItem("shoppingCart", JSON.stringify(cart));
    if (user) return navigate("/checkout", { state: { cart, user } });
    sendToLogin("checkout");
  };

  return { buyNow, checkout };
}
