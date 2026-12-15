import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios.jsx";
import { getUser } from "../utils/storage.js";
import { groupOrders } from "../utils/orders.js";

// Loads the logged-in customer's orders, and the products they refer to
export default function useMyOrders() {
  const [user] = useState(getUser);
  const [products, setProducts] = useState([]);
  const [rawOrders, setRawOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      localStorage.removeItem("user");
      navigate("/ulogin");
      return;
    }
    const fetchData = async () => {
      try {
        const [productsRes, ordersRes] = await Promise.all([api.get("/products"), api.get("/orders")]);
        setProducts(productsRes.data);
        // SECURITY: this filtering belongs on the server. Change it here once it does.
        const phone = user.phonenumber || user.phone || "";
        const email = user.email || "";
        setRawOrders(ordersRes.data.filter((o) => (phone && o.cust_phone === phone) || (email && o.cust_email === email)));
      } catch (err) {
        console.error("Error fetching orders:", err);
        setError("Failed to load some data. Please refresh.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, navigate]);

  const orders = useMemo(() => groupOrders(rawOrders, products), [rawOrders, products]);

  return { user, products, orders, loading, error };
}
