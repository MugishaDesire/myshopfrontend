import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import usePagination from "../hooks/usePagination.js";
import Pagination from "../components/Pagination.jsx";
import Icon from "../components/Icon.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import { groupOrders } from "../utils/orders.js";
import { PRODUCT_CATEGORIES as CATEGORIES, productImage } from "../utils/product.js";
import { io } from "socket.io-client";

const BASE = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:5000`;

// ── UI helpers (presentation only) ──────────────────────────
// Tiny trend line shown inside a stat card
function Sparkline({ values }) {
  const max = Math.max(...values, 1);
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${30 - (v / max) * 26}`).join(" ");
  return (
    <svg className="sparkline" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const STATUS_COLORS = { Delivered: "#16a34a", Paid: "#9ca3af", Pending: "#374151", Assigned: "#374151" };

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: "home" },
  { id: "products", label: "Products", icon: "box" },
  { id: "orders",   label: "Orders",   icon: "cart" },
  { id: "couriers", label: "Couriers", icon: "truck" },
  { id: "cashout",  label: "Cashout",  icon: "wallet" },
];


export default function AdminDashboard({ onLogout }) {
  const navigate = useNavigate();

  // ── Sidebar: hidden by default ──────────────────────────────
  const [hovered, setHovered] = useState(false); // cursor is near the sidebar
  const [pinned,  setPinned]  = useState(false); // toggle button keeps it open
  const menuOpen = hovered || pinned;
  const closeTimer = useRef(null);

  const showSidebar = (e) => {
    if (e.pointerType !== "mouse") return; // touch screens use the button only
    clearTimeout(closeTimer.current);
    setHovered(true);
  };

  const hideSidebar = (e) => {
    if (e.pointerType !== "mouse") return;
    // small delay so it doesn't flicker if the cursor slips out for a moment
    closeTimer.current = setTimeout(() => setHovered(false), 300);
  };

  const closeSidebar = () => { setPinned(false); setHovered(false); };

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // ── Original state (unchanged) ──────────────────────────────
  const [products, setProducts] = useState([]);
  const [orders,   setOrders]   = useState([]);
  const [newItem,  setNewItem]  = useState({ name: "", price: "", stock: "", description: "", category: "", imageFile: null });
  const [editId,   setEditId]   = useState(null);
  const [editItem, setEditItem] = useState({ name: "", price: "", stock: "", description: "", category: "", imageFile: null });
  const [activeTab, setActiveTab] = useState("overview");
  const [loading,   setLoading]   = useState({ products: true, orders: true });
  const [error,     setError]     = useState("");
  const [success,   setSuccess]   = useState("");

  // ── Cashout state (unchanged) ───────────────────────────────
  const [cashout,       setCashout]       = useState({ phone: "", amount: "" });
  const [cashoutStatus, setCashoutStatus] = useState(null);
  const [cashoutRef,    setCashoutRef]    = useState(null);
  const [cashoutError,  setCashoutError]  = useState("");

  // ── Courier state ──────────────────────────────────────────
  const [couriers,        setCouriers]        = useState([]);
  const [courierLoading,  setCourierLoading]  = useState(false);
  const [newCourier,      setNewCourier]      = useState({ name: "", email: "", phone: "", password: "" });
  const [courierFormErr,  setCourierFormErr]  = useState("");
  const [courierFormOk,   setCourierFormOk]   = useState("");
  const [creatingCourier, setCreatingCourier] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");

  // ── Assign modal state ─────────────────────────────────────
  const [assignModal,   setAssignModal]   = useState(null);
  const [assignCourier, setAssignCourier] = useState("");
  const [assignLoading, setAssignLoading] = useState(false);

  // ── View Details modal state ───────────────────────────────
  const [detailsModal, setDetailsModal] = useState(null);

  // ── Admin profile (fetched fresh from DB) ───────────────────
  const [adminProfile, setAdminProfile] = useState(null);

  // ── Socket: live order status updates from courier ──────────
  const socketRef = useRef(null);

  useEffect(() => {
    const socket = io(BASE);
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("admin:join");
    });

    socket.on("order:status_changed", ({ orderId, status }) => {
      setOrders(prev =>
        prev.map(o => o.id === orderId ? { ...o, status } : o)
      );
      showMessage(
        status === "Delivered"
          ? `✅ Order #${orderId} has been delivered!`
          : `🚚 Order #${orderId} updated to ${status}`
      );
    });

    return () => socket.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCashout = async () => {
    const { phone, amount } = cashout;
    if (!phone || !amount)
      return setCashoutError("Both phone number and amount are required.");
    if (!/^07[2389]\d{7}$/.test(phone.replace(/\s+/g, "")))
      return setCashoutError("Enter a valid MTN or Airtel Rwanda number (e.g. 078xxxxxxx).");
    if (Number(amount) < 100)
      return setCashoutError("Minimum cashout amount is 100 RWF.");
    setCashoutError("");
    setCashoutStatus("loading");
    try {
      const res = await api.post(`/api/payment/cashout`, {
        amount: Math.round(Number(amount)), phone,
      });
      const { ref } = res.data;
      setCashoutRef(ref);
      let attempts = 0;
      const interval = setInterval(async () => {
        attempts++;
        try {
          const statusRes = await api.get(`/api/payment/status/${ref}`);
          if (statusRes.data.status === "successful") { clearInterval(interval); setCashoutStatus("successful"); }
          else if (statusRes.data.status === "failed") { clearInterval(interval); setCashoutStatus("failed"); setCashoutError("Transfer was rejected. Please try again."); }
          else if (attempts >= 20) { clearInterval(interval); setCashoutStatus("failed"); setCashoutError("Transfer timed out. Check your Paypack dashboard."); }
        } catch { clearInterval(interval); setCashoutStatus("failed"); setCashoutError("Could not verify transfer status."); }
      }, 3000);
    } catch (err) { setCashoutStatus("failed"); setCashoutError(err.response?.data?.error || "Transfer failed. Please try again."); }
  };

  const resetCashout = () => {
    setCashout({ phone: "", amount: "" });
    setCashoutStatus(null);
    setCashoutRef(null);
    setCashoutError("");
  };

  const handleLogout = () => {
    if (!window.confirm("Are you sure you want to logout?")) return;
    sessionStorage.removeItem("adminVerified");
    sessionStorage.removeItem("pendingAdminId");
    if (onLogout) onLogout();
    navigate("/login", { replace: true });
  };

  const groupedOrders = useMemo(() => groupOrders(orders, products), [orders, products]);

  const pendingOrders = useMemo(() =>
    groupedOrders.filter(o => o.status !== "Delivered" && o.status !== "Paid").length,
  [groupedOrders]);

  const salesByStatus = useMemo(() => {
    const stats = { total: 0, pending: 0, paid: 0, delivered: 0 };
    groupedOrders.forEach(order => {
      stats.total += order.totalAmount;
      if      (order.status === "Pending")   stats.pending   += order.totalAmount;
      else if (order.status === "Paid")      stats.paid      += order.totalAmount;
      else if (order.status === "Delivered") stats.delivered += order.totalAmount;
    });
    return stats;
  }, [groupedOrders]);

  const showMessage = (message, isError = false) => {
    if (isError) { setError(message);   setTimeout(() => setError(""),   3000); }
    else         { setSuccess(message); setTimeout(() => setSuccess(""), 3000); }
  };

  // Shows what the server actually said (including "Too many requests")
  const errorText = (err, fallback) =>
    err.response?.data?.message || err.response?.data?.error || fallback;

  // ── Fetch couriers ─────────────────────────────────────────
  const fetchCouriers = async () => {
    try {
      setCourierLoading(true);
      const res = await api.get(`/user/couriers`);
      setCouriers(Array.isArray(res.data.couriers) ? res.data.couriers : []);
    } catch (err) {
      console.error("Failed to load couriers", err);
      setCouriers([]);
      showMessage("Failed to load couriers", true);
    } finally {
      setCourierLoading(false);
    }
  };

  
  const fetchAdminProfile = async () => {
    if (!adminUser?.id) return;
    try {
      const res = await api.get(`/admin/profile/${adminUser.id}`);
      setAdminProfile(res.data.admin);
    } catch (err) {
      console.error("Failed to load admin profile", err);
    }
  };

  // ── Fetch products + orders + couriers on mount ────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading({ products: true, orders: true });
        const [productsRes, ordersRes] = await Promise.all([
          api.get(`/products`),
          api.get(`/orders`),
        ]);
        setProducts(productsRes.data);
        setOrders(ordersRes.data);
        setLoading({ products: false, orders: false });
      } catch (err) {
        console.error(err);
        setError("Failed to load data. Please check your connection.");
        setLoading({ products: false, orders: false });
      }
    };
    fetchData();
    fetchCouriers();
    fetchAdminProfile();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Product CRUD (unchanged) ────────────────────────────────
  const addProduct = async () => {
    if (!newItem.name || !newItem.price || !newItem.stock || !newItem.category) {
      showMessage("Please fill in all required fields including category", true); return;
    }
    try {
      const formData = new FormData();
      formData.append("name",        newItem.name);
      formData.append("price",       newItem.price);
      formData.append("description", newItem.description);
      formData.append("stock",       Number(newItem.stock));
      formData.append("category",    newItem.category);
      if (newItem.imageFile) formData.append("image", newItem.imageFile);
      const res = await api.post(`/products`, formData, { headers: { "Content-Type": "multipart/form-data" } });
      setProducts([...products, {
        id:          res.data.productId,
        name:        newItem.name,
        price:       newItem.price,
        description: newItem.description,
        stock:       Number(newItem.stock),
        category:    newItem.category,
        image:       res.data.image || null,
      }]);
      setNewItem({ name: "", price: "", stock: "", description: "", category: "", imageFile: null });
      showMessage("Product added successfully!");
    } catch (err) { console.error(err); showMessage(errorText(err, "Failed to add product"), true); }
  };

  const deleteProduct = (id, name) => {
    if (!id) return showMessage("Invalid product ID", true);
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
    api.delete(`/products/${id}`)
      .then(() => { setProducts(products.filter(p => p.id !== id)); showMessage("Product deleted successfully!"); })
      .catch(err => { console.error(err); showMessage(errorText(err, "Failed to delete product"), true); });
  };

  const startEdit = (product) => {
    setEditId(product.id);
    setEditItem({
      name:        product.name,
      price:       product.price,
      stock:       product.stock,
      description: product.description || "",
      category:    product.category    || "",
      imageFile:   null,
    });
  };

  const saveEdit = () => {
    if (!editItem.name || !editItem.price || !editItem.stock || !editItem.category) {
      showMessage("Please fill in all required fields including category", true); return;
    }
    const formData = new FormData();
    formData.append("name",        editItem.name);
    formData.append("price",       editItem.price);
    formData.append("stock",       editItem.stock);
    formData.append("description", editItem.description);
    formData.append("category",    editItem.category);
    if (editItem.imageFile) formData.append("image", editItem.imageFile);
    api.put(`/products/${editId}`, formData, { headers: { "Content-Type": "multipart/form-data" } })
      .then((res) => {
        const { imageFile: _imageFile, ...fields } = editItem; // the File object isn't product data
        setProducts(prev => prev.map(p => p.id === editId
          ? { ...p, ...fields, stock: Number(fields.stock), image: res.data.image ?? p.image }
          : p
        ));
        setEditId(null);
        setEditItem({ name: "", price: "", stock: "", description: "", category: "", imageFile: null });
        showMessage("Product updated successfully!");
      })
      .catch(err => { console.error(err); showMessage(errorText(err, "Failed to update product"), true); });
  };

  // ── Order status update ────────────────────────────────────
  const updateOrderStatus = async (orderGroup, customerName) => {
    const itemCount = orderGroup.items.length;
    if (!window.confirm(`Update status for ${customerName}'s order (${itemCount} item${itemCount > 1 ? "s" : ""})?`)) return;
    try {
      const responses = await Promise.all(
        orderGroup.orderIds.map(orderId => api.patch(`/orders/${orderId}/status`))
      );
      const newStatus = responses[0].data.status;
      setOrders(orders.map(o => orderGroup.orderIds.includes(o.id) ? { ...o, status: newStatus } : o));
      showMessage(`Order status updated to ${newStatus}!`);
      // If detailsModal is open for this order, update it too
      if (detailsModal && detailsModal.id === orderGroup.id) {
        setDetailsModal(prev => ({ ...prev, status: newStatus }));
      }
    } catch (err) { console.error(err); showMessage(errorText(err, "Failed to update order status"), true); }
  };

  // ── Courier CRUD ────────────────────────────────────────────
  const createCourier = async () => {
    const { name, email, phone, password } = newCourier;
    setCourierFormErr("");
    setCourierFormOk("");

    if (!name || !email || !phone || !password)
      return setCourierFormErr("All fields are required.");
    if (password.length < 6)
      return setCourierFormErr("Password must be at least 6 characters.");
    if (!/^07[2389]\d{7}$/.test(phone.replace(/\s+/g, "")))
      return setCourierFormErr("Enter a valid MTN or Airtel Rwanda number.");

    setCreatingCourier(true);
    try {
      await api.post(`/user/courier`, {
        fullname:    name,
        email,
        phonenumber: phone,
        password,
      });
      setCourierFormOk(`✅ Courier account for ${name} created successfully!`);
      setNewCourier({ name: "", email: "", phone: "", password: "" });
      fetchCouriers();
      setTimeout(() => setCourierFormOk(""), 4000);
    } catch (err) {
      setCourierFormErr(err.response?.data?.message || "Failed to create courier account.");
    } finally {
      setCreatingCourier(false);
    }
  };

  const deleteCourier = async (id, name) => {
    if (!window.confirm(`Remove courier "${name}"?\nTheir undelivered orders will be unassigned.`)) return;
    try {
      await api.delete(`/user/courier/${id}`);
      setCouriers(couriers.filter(c => c.id !== id));
      setOrders(orders.map(o => o.courier_id === id ? { ...o, courier_id: null, status: "Paid" } : o));
      showMessage("Courier removed successfully!");
    } catch (err) {
      console.error(err);
      showMessage("Failed to remove courier", true);
    }
  };

  const openAssignModal = (orderGroup) => {
    setAssignModal(orderGroup);
    setAssignCourier(orderGroup.courier_id?.toString() || "");
  };

  const confirmAssign = async () => {
    if (!assignCourier) {
      showMessage("Please select a courier", true);
      return;
    }
    setAssignLoading(true);
    try {
      await Promise.all(
        assignModal.orderIds.map(id =>
          api.patch(`/orders/${id}/assign`, {
            courier_id: Number(assignCourier),
          })
        )
      );
      setOrders(prev =>
        prev.map(o =>
          assignModal.orderIds.includes(o.id)
            ? { ...o, courier_id: Number(assignCourier), status: "Assigned" }
            : o
        )
      );
      const assignedCourier = couriers.find(c => c.id === Number(assignCourier));
      showMessage(`✅ Order assigned to ${assignedCourier?.fullname || "courier"} successfully!`);
      setAssignModal(null);
      setAssignCourier("");
    } catch (err) {
      console.error("Assignment error:", err);
      showMessage(err.response?.data?.message || "Failed to assign courier", true);
    } finally {
      setAssignLoading(false);
    }
  };

  const getCourierName = (courier_id) => {
    const c = couriers.find(c => c.id === courier_id);
    return c ? c.fullname : null;
  };

  const couriersWithStats = useMemo(() => {
    if (!Array.isArray(couriers)) return [];
    return couriers.map(c => ({
      ...c,
      activeCount:    orders.filter(o => o.courier_id === c.id && o.status === "Assigned").length,
      deliveredCount: orders.filter(o => o.courier_id === c.id && o.status === "Delivered").length,
    }));
  }, [couriers, orders]);

  const unassignedOrders = useMemo(() =>
    groupedOrders.filter(o => o.status === "Paid" && !o.courier_id),
  [groupedOrders]);

  const filteredOrders = useMemo(() =>
    statusFilter === "all"
      ? groupedOrders
      : groupedOrders.filter(o => o.status === statusFilter),
  [groupedOrders, statusFilter]);

  const productsPager = usePagination(products);
  const ordersPager = usePagination(filteredOrders, 10, statusFilter);

  const adminUser = (() => {
    try { return JSON.parse(localStorage.getItem("authUser")); }
    catch { return null; }
  })();

  const markDelivered = async (orderGroup) => {
    if (!window.confirm(`Mark ${orderGroup.cust_name}'s order as Delivered?`)) return;
    try {
      const responses = await Promise.all(
        orderGroup.orderIds.map(id =>
          api.patch(`/orders/${id}/status`, { status: "Delivered" })
        )
      );
      const newStatus = responses[0].data.status; // what was really saved
      setOrders(prev =>
        prev.map(o =>
          orderGroup.orderIds.includes(o.id) ? { ...o, status: newStatus } : o
        )
      );
      showMessage(`✅ Order marked as ${newStatus}!`);
      if (detailsModal && detailsModal.id === orderGroup.id) {
        setDetailsModal(prev => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      console.error(err);
      showMessage(errorText(err, "Failed to mark as delivered"), true);
    }
  };

  // ── Format date helper ─────────────────────────────────────
  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleString("en-RW", {
      day: "numeric", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  // ── Overview data (derived from orders already loaded) ──────
  const monthlySales = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const inMonth = groupedOrders.filter(o => {
        const d = new Date(o.created_at);
        return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
      });
      return {
        label:   month.toLocaleString("en-US", { month: "short" }),
        revenue: inMonth.reduce((sum, o) => sum + o.totalAmount, 0),
        orders:  inMonth.length,
      };
    });
  }, [groupedOrders]);

  const statusBreakdown = useMemo(() => {
    let start = 0; // where each donut slice begins, in percent
    return Object.entries(STATUS_COLORS).map(([status, color]) => {
      const count = groupedOrders.filter(o => o.status === status).length;
      const percent = groupedOrders.length ? (count / groupedOrders.length) * 100 : 0;
      const slice = { status, color, count, percent, start };
      start += percent;
      return slice;
    });
  }, [groupedOrders]);

  const topProducts = useMemo(() => {
    const totals = {};
    groupedOrders.flatMap(group => group.items).forEach(item => {
      totals[item.productId] ??= { id: item.productId, name: item.productName, sold: 0, revenue: 0 };
      totals[item.productId].sold    += item.qty;
      totals[item.productId].revenue += item.subtotal;
    });
    return Object.values(totals).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [groupedOrders]);

  const customerCount = useMemo(() =>
    new Set(groupedOrders.map(o => o.cust_phone).filter(Boolean)).size,
  [groupedOrders]);

  const money = (n) => `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const chartMax = Math.max(...monthlySales.map(m => m.revenue), 1) * 1.15;
  const chartX = (i) => ((i + 0.5) / monthlySales.length) * 100;
  const chartY = (v) => 100 - (v / chartMax) * 100;
  const chartLine = monthlySales.map((m, i) => `${chartX(i)},${chartY(m.revenue)}`).join(" ");

  const adminName = adminProfile?.name?.split(" ")[0] || adminUser?.name?.split(" ")[0] || "Admin";
  const adminEmail = adminProfile?.email || adminUser?.email || "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const pageTitle = NAV_ITEMS.find(n => n.id === activeTab)?.label;

  const openTab = (tab) => {
    setActiveTab(tab);
    // on small screens the sidebar covers the page, so close it after choosing
    if (window.matchMedia("(max-width:900px)").matches) closeSidebar();
  };

  return (
    <>
      {/* ══════════════════════════════════════════════════════
          VIEW DETAILS MODAL
      ══════════════════════════════════════════════════════ */}
      {detailsModal && (
        <div className="modal-overlay" onClick={() => setDetailsModal(null)}>
          <div className="modal-box details-modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-row">
                <span className="modal-icon">📋</span>
                <h3>Order Details</h3>
              </div>
              <button className="modal-close" onClick={() => setDetailsModal(null)}>✕</button>
            </div>

            <div className="modal-body details-modal-body">
              {/* Customer info */}
              <div className="details-customer-card">
                <div className="details-customer-avatar">
                  {detailsModal.cust_name?.[0]?.toUpperCase() || "?"}
                </div>
                <div className="details-customer-info">
                  <h4>{detailsModal.cust_name}</h4>
                  <div className="details-customer-meta">
                    {detailsModal.cust_phone && <span>📱 {detailsModal.cust_phone}</span>}
                    {detailsModal.cust_email && <span>✉️ {detailsModal.cust_email}</span>}
                    {detailsModal.location   && <span>📍 {detailsModal.location}</span>}
                  </div>
                </div>
                <div className="details-status-badge">
                  <span className={`status ${detailsModal.status?.toLowerCase()}`}>
                    {detailsModal.status}
                  </span>
                </div>
              </div>

              {/* Order meta */}
              <div className="details-meta-row">
                <div className="details-meta-item">
                  <span className="details-meta-label">Order Date</span>
                  <span className="details-meta-value">{formatDate(detailsModal.created_at)}</span>
                </div>
                <div className="details-meta-item">
                  <span className="details-meta-label">Items</span>
                  <span className="details-meta-value">{detailsModal.totalItems} item{detailsModal.totalItems !== 1 ? "s" : ""}</span>
                </div>
                {detailsModal.courier_id && (
                  <div className="details-meta-item">
                    <span className="details-meta-label">Courier</span>
                    <span className="details-meta-value courier-highlight">
                      🚚 {getCourierName(detailsModal.courier_id) || `Courier #${detailsModal.courier_id}`}
                    </span>
                  </div>
                )}
              </div>

              {/* Products ordered */}
              <div className="details-section-label">Products Ordered</div>
              <div className="details-items-list">
                <div className="details-items-header">
                  <span>Product</span>
                  <span>Qty</span>
                  <span>Unit Price</span>
                  <span>Subtotal</span>
                </div>
                {detailsModal.items.map((item, i) => (
                  <div key={item.id || i} className="details-item-row">
                    <div className="details-item-name">
                      <div className="details-item-dot" />
                      <span>{item.productName}</span>
                    </div>
                    <span className="details-item-qty">×{item.qty}</span>
                    <span className="details-item-price">${parseFloat(item.price || 0).toFixed(2)}</span>
                    <span className="details-item-subtotal">${parseFloat(item.subtotal || 0).toFixed(2)}</span>
                  </div>
                ))}
                <div className="details-items-total">
                  <span>Total</span>
                  <span className="details-total-amount">${detailsModal.totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Footer actions */}
            <div className="modal-footer details-modal-footer">
              {detailsModal.status !== "Delivered" && detailsModal.status !== "Pending" && (
                <button
                  className={`assign-courier-btn ${!detailsModal.courier_id && detailsModal.status === "Paid" ? "assign-courier-btn-urgent" : ""}`}
                  onClick={() => { setDetailsModal(null); openAssignModal(detailsModal); }}
                >
                  🚚 {detailsModal.courier_id ? "Reassign Courier" : "Assign Courier"}
                </button>
              )}
              {detailsModal.status !== "Delivered" && (
                <button
                  className="mark-delivered-btn"
                  onClick={() => { markDelivered(detailsModal); setDetailsModal(null); }}
                >
                  ✅ Mark Delivered
                </button>
              )}
              {detailsModal.status !== "Delivered" && (
                <button
                  className="update-status-button"
                  onClick={() => updateOrderStatus(detailsModal, detailsModal.cust_name)}
                >
                  🔄 Update Status
                </button>
              )}
              <button className="modal-cancel-btn" onClick={() => setDetailsModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════
          ASSIGN COURIER MODAL
      ══════════════════════════════════════════════════════ */}
      {assignModal && (
        <div className="modal-overlay" onClick={() => setAssignModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-row">
                <span className="modal-icon">🚚</span>
                <h3>Assign Courier</h3>
              </div>
              <button className="modal-close" onClick={() => setAssignModal(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="modal-order-info">
                <div className="modal-order-customer">
                  <span className="modal-order-avatar">{assignModal.cust_name?.[0]?.toUpperCase()}</span>
                  <div>
                    <strong>{assignModal.cust_name}</strong>
                    <span>{assignModal.items.length} item{assignModal.items.length > 1 ? "s" : ""} · 📍 {assignModal.location}</span>
                  </div>
                </div>
              </div>
              <p className="modal-section-label">Select a courier</p>
              {couriers.length === 0 ? (
                <div className="modal-no-couriers">
                  <span>😕</span>
                  <p>No couriers yet. Create one in the <strong>Couriers</strong> tab first.</p>
                </div>
              ) : (
                <div className="courier-options">
                  {couriersWithStats.map(c => (
                    <label key={c.id} className={`courier-option ${assignCourier === c.id.toString() ? "selected" : ""}`}>
                      <input type="radio" name="courier" value={c.id} checked={assignCourier === c.id.toString()} onChange={e => setAssignCourier(e.target.value)} />
                      <div className="co-avatar">{c.fullname?.[0]?.toUpperCase()}</div>
                      <div className="co-info">
                        <strong>{c.fullname}</strong>
                        <span>{c.phonenumber || c.email}</span>
                      </div>
                      <div className="co-stats">
                        <span className="co-stat active">{c.activeCount} active</span>
                        <span className="co-stat done">{c.deliveredCount} done</span>
                      </div>
                      {assignCourier === c.id.toString() && <span className="co-check">✓</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="modal-cancel-btn" onClick={() => setAssignModal(null)}>Cancel</button>
              <button className="modal-confirm-btn" onClick={confirmAssign} disabled={!assignCourier || assignLoading || couriers.length === 0}>
                {assignLoading ? <><span className="btn-spinner" />Assigning...</> : "✓ Confirm Assignment"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={`admin-layout ${pinned ? "pinned" : ""}`}>

        {/* ── Sidebar ── */}
        {menuOpen && <div className="sidebar-backdrop" onClick={closeSidebar} />}
        <div className={`sidebar-dock ${menuOpen ? "open" : ""}`} onPointerEnter={showSidebar} onPointerLeave={hideSidebar}>
        <aside className="sidebar" id="admin-sidebar">
          <div className="brand">
           <div className="brand-logo"><span role="img" aria-label="MyShop" style={{ fontSize: 27 }}>🛍️</span></div>
            <div><strong>MyShop</strong><span>Shop Smart, Live Better</span></div>
          </div>

          <nav className="side-nav">
            {NAV_ITEMS.map(item => (
              <button key={item.id} className={`side-link ${activeTab === item.id ? "active" : ""}`} onClick={() => openTab(item.id)}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {item.id === "orders" && unassignedOrders.length > 0 && <span className="tab-badge">{unassignedOrders.length}</span>}
              </button>
            ))}
          </nav>

          <div className="side-footer">
            <div className="side-user">
              <div className="user-avatar">{adminName[0]?.toUpperCase()}</div>
              <div className="side-user-info"><strong>{adminName}</strong><span>{adminEmail}</span></div>
            </div>
            <button className="side-link" onClick={handleLogout}><Icon name="logout" /><span>Logout</span></button>
          </div>
        </aside>

          {/* invisible strip: makes "near the edge" count as hovering */}
          <div className="hover-zone" />

          <button
            className="sidebar-toggle"
            onClick={() => (pinned ? closeSidebar() : setPinned(true))}
            aria-label={pinned ? "Hide menu" : "Keep menu open"}
            aria-pressed={pinned}
            aria-controls="admin-sidebar"
            title={pinned ? "Hide menu" : "Keep menu open"}
          >
            {pinned ? "‹" : menuOpen ? "📌" : "›"}
            {!menuOpen && unassignedOrders.length > 0 && <span className="toggle-dot" />}
          </button>
        </div>

        <div className="main-column">

          {/* ── Top bar ── */}
          <header className="topbar">
            <h1>{pageTitle}</h1>
            <div className="topbar-user">
              <div className="user-avatar">{adminName[0]?.toUpperCase()}</div>
              <span>{adminName}</span>
            </div>
          </header>

          <main className="dashboard-container">

        {/* ── Notifications ── */}
        {error   && <div className="notification error" role="alert"><span>⚠️</span><span>{error}</span></div>}
        {success && <div className="notification success" role="status"><span>✅</span><span>{success}</span></div>}

        {/* ══════════════════════════════════════════════════════
            OVERVIEW TAB
        ══════════════════════════════════════════════════════ */}
        {activeTab === "overview" && (
          <>
            <div className="greeting">
              <h2>👋 {greeting}, {adminName}</h2>
              <p>Here's what's happening with your store today.</p>
            </div>

            <div className="stats-grid">
              <div className="stat-card violet">
                <div className="stat-icon"><Icon name="chart" size={24} /></div>
                <div className="stat-content"><span className="stat-label">Total Revenue</span><span className="stat-value">{money(salesByStatus.total)}</span><span className="stat-note">All orders</span></div>
                <Sparkline values={monthlySales.map(m => m.revenue)} />
              </div>
              <div className="stat-card blue">
                <div className="stat-icon"><Icon name="cart" size={24} /></div>
                <div className="stat-content"><span className="stat-label">Total Orders</span><span className="stat-value">{groupedOrders.length}</span><span className="stat-note">{pendingOrders} pending or assigned</span></div>
                <Sparkline values={monthlySales.map(m => m.orders)} />
              </div>
              <div className="stat-card green">
                <div className="stat-icon"><Icon name="users" size={24} /></div>
                <div className="stat-content"><span className="stat-label">Customers</span><span className="stat-value">{customerCount}</span><span className="stat-note">Unique phone numbers</span></div>
              </div>
              <div className="stat-card indigo">
                <div className="stat-icon"><Icon name="box" size={24} /></div>
                <div className="stat-content"><span className="stat-label">Total Products</span><span className="stat-value">{products.length}</span><span className="stat-note">{couriers.length} courier{couriers.length !== 1 ? "s" : ""}</span></div>
              </div>
            </div>

            <div className="overview-grid">
              <section className="panel">
                <div className="panel-header"><h3><Icon name="chart" /> Revenue Overview</h3><span className="panel-hint">Last 6 months</span></div>
                <div className="chart">
                  <div className="chart-y">
                    {[1, 0.75, 0.5, 0.25, 0].map(f => <span key={f}>${Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(chartMax * f)}</span>)}
                  </div>
                  <div className="chart-plot">
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                      {[0, 25, 50, 75, 100].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} className="grid-line" />)}
                      <polygon points={`${chartX(0)},100 ${chartLine} ${chartX(monthlySales.length - 1)},100`} className="chart-area" />
                      <polyline points={chartLine} className="chart-stroke" />
                    </svg>
                    {monthlySales.map((m, i) => (
                      <div key={m.label} className="chart-hit" style={{ left: `${chartX(i)}%`, width: `${100 / monthlySales.length}%` }} tabIndex={0} aria-label={`${m.label}: ${money(m.revenue)}`}>
                        <span className="chart-dot" style={{ top: `${chartY(m.revenue)}%` }} />
                        <span className="chart-tip" style={{ top: `${chartY(m.revenue)}%` }}>{money(m.revenue)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="chart-x">{monthlySales.map(m => <span key={m.label}>{m.label}</span>)}</div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-header"><h3><Icon name="box" /> Orders by Status</h3><button className="link-button" onClick={() => openTab("orders")}>View All →</button></div>
                <div className="donut-wrap">
                  <div className="donut">
                    <svg viewBox="0 0 42 42">
                      <circle cx="21" cy="21" r="16" fill="none" stroke="#f3f4f6" strokeWidth="6" />
                      {statusBreakdown.filter(s => s.count > 0).map(s => (
                        <circle key={s.status} cx="21" cy="21" r="16" fill="none" stroke={s.color} strokeWidth="6" pathLength="100"
                          strokeDasharray={`${Math.max(s.percent - 0.8, 0.1)} 100`} strokeDashoffset={-s.start} transform="rotate(-90 21 21)">
                          <title>{`${s.status}: ${s.count}`}</title>
                        </circle>
                      ))}
                    </svg>
                    <div className="donut-center"><strong>{groupedOrders.length}</strong><span>Total Orders</span></div>
                  </div>
                  <ul className="legend">
                    {statusBreakdown.map(s => (
                      <li key={s.status}><i style={{ background: s.color }} /><div><strong>{s.status}</strong><span>{s.count} ({s.percent.toFixed(1)}%)</span></div></li>
                    ))}
                  </ul>
                </div>
              </section>

              <section className="panel">
                <div className="panel-header"><h3><Icon name="cart" /> Recent Orders</h3><button className="link-button" onClick={() => openTab("orders")}>View All →</button></div>
                {loading.orders ? <div className="loading-state"><div className="spinner"></div></div>
                : groupedOrders.length === 0 ? <p className="panel-empty">No orders yet.</p> : (
                  <div className="table-scroll">
                    <table className="orders-table">
                      <thead><tr><th>Order ID</th><th>Customer</th><th>Date</th><th>Amount</th><th>Status</th><th></th></tr></thead>
                      <tbody>
                        {groupedOrders.slice(0, 5).map(o => (
                          <tr key={o.id}>
                            <td>#{o.id}</td>
                            <td>{o.cust_name}</td>
                            <td>{formatDate(o.created_at)}</td>
                            <td><strong>{money(o.totalAmount)}</strong></td>
                            <td><span className={`status ${o.status?.toLowerCase()}`}>{o.status}</span></td>
                            <td><button className="link-button" onClick={() => setDetailsModal(o)}>View</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-header"><h3>🏆 Top Selling Products</h3><button className="link-button" onClick={() => openTab("products")}>View All →</button></div>
                {topProducts.length === 0 ? <p className="panel-empty">No sales yet.</p> : (
                  <ul className="top-list">
                    {topProducts.map(t => {
                      const image = products.find(p => p.id === t.id)?.image;
                      return (
                        <li key={t.id}>
                          <div className="top-thumb">{image ? <img src={productImage({ image })} alt="" /> : <Icon name="box" />}</div>
                          <div className="top-info"><strong>{t.name}</strong><span>{t.sold} sold</span></div>
                          <b>{money(t.revenue)}</b>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>

        <div className="revenue-summary">
          <h2 className="summary-header"><span className="header-icon">💰</span>Revenue by Status</h2>
          <div className="summary-content">
            <div className="total-revenue">
              <span className="revenue-label">Total Revenue</span>
              <span className="revenue-amount">${salesByStatus.total.toFixed(2)}</span>
            </div>
            <div className="revenue-breakdown">
              <div className="revenue-item pending"><span>⏳ Pending</span><strong>${salesByStatus.pending.toFixed(2)}</strong></div>
              <div className="revenue-item paid"><span>💳 Paid</span><strong>${salesByStatus.paid.toFixed(2)}</strong></div>
              <div className="revenue-item delivered"><span>✅ Delivered</span><strong>${salesByStatus.delivered.toFixed(2)}</strong></div>
            </div>
            <div className="orders-count">From {groupedOrders.length} order{groupedOrders.length !== 1 ? "s" : ""}</div>
          </div>
        </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════
            PRODUCTS TAB
        ══════════════════════════════════════════════════════ */}
        {activeTab === "products" && (
          <>
            <div className="form-section">
              <h2 className="section-header"><span className="header-icon">➕</span>Add New Product</h2>
              <div className="form-grid">
                <div className="form-field"><label>Product Name <span className="required">*</span></label><input type="text" placeholder="e.g. Wireless Headphones" value={newItem.name} onChange={e => setNewItem({ ...newItem, name: e.target.value })} /></div>
                <div className="form-field"><label>Price ($) <span className="required">*</span></label><input type="number" placeholder="0.00" min="0" step="0.01" value={newItem.price} onChange={e => setNewItem({ ...newItem, price: e.target.value })} /></div>
                <div className="form-field"><label>Stock Quantity <span className="required">*</span></label><input type="number" placeholder="0" min="0" value={newItem.stock} onChange={e => setNewItem({ ...newItem, stock: e.target.value })} /></div>
                <div className="form-field">
                  <label>Category <span className="required">*</span></label>
                  <select className="category-select" value={newItem.category} onChange={e => setNewItem({ ...newItem, category: e.target.value })}>
                    <option value="">Select a category</option>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="form-field full-width"><label>Description</label><textarea rows={3} placeholder="Describe the product..." value={newItem.description} onChange={e => setNewItem({ ...newItem, description: e.target.value })} /></div>
                <div className="form-field">
                  <label>Product Image</label>
                  <div className="file-upload">
                    <input type="file" id="product-image" accept="image/*" onChange={e => setNewItem({ ...newItem, imageFile: e.target.files[0] })} />
                    <label htmlFor="product-image" className="file-button"><span>📁 Choose File</span></label>
                    <span className="file-name">{newItem.imageFile ? newItem.imageFile.name : "No file chosen"}</span>
                  </div>
                </div>
              </div>
              <button className="submit-button" onClick={addProduct}><span>➕</span>Add Product</button>
            </div>

            <div className="list-section">
              <h2 className="section-header"><span className="header-icon">📋</span>Product List</h2>
              {loading.products ? (
                <div className="loading-state"><div className="spinner"></div><p>Loading products...</p></div>
              ) : products.length === 0 ? (
                <div className="empty-state"><span className="empty-icon">📦</span><h3>No Products Found</h3><p>Add your first product using the form above</p></div>
              ) : (
                <>
                <div className="product-grid">
                  {productsPager.pageItems.map(p => editId === p.id ? (
                    <div key={p.id} className="product-card">
                        <div className="edit-form">
                          <h3>Edit Product</h3>
                          <div className="edit-grid">
                            <div className="edit-field">
                              <label className="edit-field-label">Product Name</label>
                              <input type="text"   placeholder="Product name" value={editItem.name}        onChange={e => setEditItem({ ...editItem, name: e.target.value })} />
                            </div>
                            <div className="edit-field">
                              <label className="edit-field-label">Price ($)</label>
                              <input type="number" placeholder="Price"        value={editItem.price}       onChange={e => setEditItem({ ...editItem, price: e.target.value })} />
                            </div>
                            <div className="edit-field">
                              <label className="edit-field-label">Stock</label>
                              <input type="number" placeholder="Stock"        value={editItem.stock}       onChange={e => setEditItem({ ...editItem, stock: e.target.value })} />
                            </div>
                            <div className="edit-field">
                              <label className="edit-field-label">Category</label>
                              <select className="category-select" value={editItem.category} onChange={e => setEditItem({ ...editItem, category: e.target.value })}>
                                <option value="">Select category</option>
                                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                            <div className="edit-field full-width">
                              <label className="edit-field-label">Description</label>
                              <textarea rows={2} placeholder="Description" value={editItem.description} onChange={e => setEditItem({ ...editItem, description: e.target.value })} />
                            </div>
                            <div className="edit-field full-width">
                              <label className="edit-field-label">Product Image</label>
                              <div className="file-upload">
                                <input type="file" id={`edit-image-${p.id}`} accept="image/*" onChange={e => setEditItem({ ...editItem, imageFile: e.target.files[0] })} />
                                <label htmlFor={`edit-image-${p.id}`} className="file-button small"><span>📁 Change Image</span></label>
                                <span className="file-name">{editItem.imageFile ? editItem.imageFile.name : "No file chosen"}</span>
                              </div>
                            </div>
                          </div>
                          <div className="edit-actions">
                            <button className="save-button"   onClick={saveEdit}>Save Changes</button>
                            <button className="cancel-button" onClick={() => setEditId(null)}>Cancel</button>
                          </div>
                        </div>
                    </div>
                  ) : (
                    <ProductCard key={p.id} product={p}>
                      <div className="product-actions">
                        <button className="action-button edit"   onClick={() => startEdit(p)}><span>✏️</span>Edit</button>
                        <button className="action-button delete" onClick={() => deleteProduct(p.id, p.name)}><span>🗑️</span>Delete</button>
                      </div>
                    </ProductCard>
                  ))}
                </div>
                <Pagination pagination={productsPager} label="products" />
                </>
              )}
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════
            ORDERS TAB
        ══════════════════════════════════════════════════════ */}
        {activeTab === "orders" && (
          <div className="list-section">
            <h2 className="section-header"><span className="header-icon">📋</span>Recent Orders</h2>

            {/* ── Status filter bar ── */}
            <div className="order-filter-bar">
              {["all", "Pending", "Paid", "Assigned", "Delivered"].map(s => (
                <button
                  key={s}
                  className={`ofb-btn ${statusFilter === s ? "active" : ""} ofb-${s.toLowerCase()}`}
                  onClick={() => setStatusFilter(s)}
                >
                  {s === "all" ? "All" : s}
                  <span className="ofb-count">
                    {s === "all"
                      ? groupedOrders.length
                      : groupedOrders.filter(o => o.status === s).length}
                  </span>
                </button>
              ))}
            </div>

            {unassignedOrders.length > 0 && statusFilter !== "Delivered" && (
              <div className="unassigned-banner">
                <span>⚠️</span>
                <span><strong>{unassignedOrders.length}</strong> paid order{unassignedOrders.length > 1 ? "s" : ""} need a courier assigned</span>
              </div>
            )}

            {loading.orders ? (
              <div className="loading-state"><div className="spinner"></div><p>Loading orders...</p></div>
            ) : filteredOrders.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📋</span>
                <h3>No {statusFilter === "all" ? "" : statusFilter} Orders</h3>
                <p>{statusFilter === "all" ? "Orders will appear here when customers make purchases" : `No orders with status "${statusFilter}" found`}</p>
              </div>
            ) : (
              <>
              <div className="orders-list">
                {ordersPager.pageItems.map(orderGroup => (
                  <div
                    key={orderGroup.id}
                    className={`order-card ${
                      orderGroup.status === "Assigned"                        ? "order-card-assigned"      :
                      orderGroup.status === "Delivered"                       ? "order-card-delivered"     :
                      orderGroup.status === "Paid" && !orderGroup.courier_id  ? "order-card-needs-courier" :
                      ""
                    }`}
                  >
                    {/* ── Order header: customer name + status ── */}
                    <div className="order-header">
                      <div className="customer-info">
                        <div className="customer-name-row">
                          <div className="order-avatar">{orderGroup.cust_name?.[0]?.toUpperCase() || "?"}</div>
                          <div>
                            <h3>{orderGroup.cust_name}</h3>
                            <div className="customer-details">
                              {orderGroup.cust_phone && <span>📱 {orderGroup.cust_phone}</span>}
                              {orderGroup.location   && <span>📍 {orderGroup.location}</span>}
                              <span>🕐 {formatDate(orderGroup.created_at)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="order-status-badge">
                        <span className={`status ${orderGroup.status?.toLowerCase()}`}>{orderGroup.status}</span>
                      </div>
                    </div>

                    {/* ── Assigned courier bar ── */}
                    {orderGroup.status === "Assigned" && orderGroup.courier_id && (
                      <div className="order-status-bar order-status-bar-assigned">
                        <span className="osb-pulse-dot" />
                        <span>Out for delivery</span>
                        <span className="osb-courier-name">🚚 {getCourierName(orderGroup.courier_id) || `Courier #${orderGroup.courier_id}`}</span>
                      </div>
                    )}
                    {orderGroup.status === "Delivered" && (
                      <div className="order-status-bar order-status-bar-delivered">
                        ✅ Delivered successfully
                      </div>
                    )}

                    {/* ── Products ordered (inline preview) ── */}
                    <div className="order-items-preview">
                      <div className="order-items-preview-label">
                        🛍️ {orderGroup.totalItems} item{orderGroup.totalItems !== 1 ? "s" : ""} ordered
                      </div>
                      <div className="order-items-chips">
                        {orderGroup.items.slice(0, 3).map((item, i) => (
                          <div key={item.id || i} className="order-item-chip">
                            <span className="chip-name">{item.productName}</span>
                            <span className="chip-qty">×{item.qty}</span>
                            <span className="chip-price">${parseFloat(item.subtotal || 0).toFixed(2)}</span>
                          </div>
                        ))}
                        {orderGroup.items.length > 3 && (
                          <div className="order-item-chip chip-more">
                            +{orderGroup.items.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>

                    {/* ── Footer: total + actions ── */}
                    <div className="order-footer">
                      <div className="order-total">
                        <span>Total:</span>
                        <strong>${orderGroup.totalAmount.toFixed(2)}</strong>
                      </div>
                      <div className="order-actions-row">
                        {/* View Details replaces Update Status as primary action */}
                        <button
                          className="view-details-btn"
                          onClick={() => setDetailsModal(orderGroup)}
                        >
                          👁 View Details
                        </button>

                        {orderGroup.status !== "Delivered" && orderGroup.status !== "Pending" && (
                          <button
                            className={`assign-courier-btn ${!orderGroup.courier_id && orderGroup.status === "Paid" ? "assign-courier-btn-urgent" : ""}`}
                            onClick={() => openAssignModal(orderGroup)}
                          >
                            🚚 {orderGroup.courier_id ? "Reassign" : "Assign Courier"}
                          </button>
                        )}

                        {orderGroup.status !== "Delivered" && (
                          <button
                            className="mark-delivered-btn"
                            onClick={() => markDelivered(orderGroup)}
                          >
                            ✅ Mark Delivered
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination pagination={ordersPager} label="orders" />
              </>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            COURIERS TAB
        ══════════════════════════════════════════════════════ */}
        {activeTab === "couriers" && (
          <>
            <div className="form-section">
              <h2 className="section-header"><span className="header-icon">➕</span>Create Courier Account</h2>
              <p className="courier-form-hint">Create a login account for a new delivery courier. They will use these credentials to access the Courier Dashboard.</p>
              <div className="form-grid">
                <div className="form-field"><label>Full Name <span className="required">*</span></label><input type="text" placeholder="e.g. Jean Paul Hakizimana" value={newCourier.name} onChange={e => setNewCourier({ ...newCourier, name: e.target.value })} disabled={creatingCourier} /></div>
                <div className="form-field"><label>Email Address <span className="required">*</span></label><input type="email" placeholder="courier@example.com" value={newCourier.email} onChange={e => setNewCourier({ ...newCourier, email: e.target.value })} disabled={creatingCourier} /></div>
                <div className="form-field"><label>Phone Number <span className="required">*</span></label><input type="tel" placeholder="078xxxxxxx" value={newCourier.phone} onChange={e => setNewCourier({ ...newCourier, phone: e.target.value })} disabled={creatingCourier} /></div>
                <div className="form-field"><label>Password <span className="required">*</span></label><input type="password" placeholder="Min. 6 characters" value={newCourier.password} onChange={e => setNewCourier({ ...newCourier, password: e.target.value })} disabled={creatingCourier} /></div>
              </div>
              {courierFormErr && <div className="courier-form-error">⚠️ {courierFormErr}</div>}
              {courierFormOk  && <div className="courier-form-ok">{courierFormOk}</div>}
              <button className={`submit-button ${creatingCourier ? "submit-button-loading" : ""}`} onClick={createCourier} disabled={creatingCourier}>
                {creatingCourier ? <><span className="btn-spinner-dark" />Creating account...</> : <><span>🚚</span>Create Courier Account</>}
              </button>
            </div>

            <div className="list-section">
              <div className="couriers-list-header">
                <h2 className="section-header" style={{ margin: 0 }}><span className="header-icon">🚚</span>Active Couriers</h2>
                <button className="cd-refresh-small" onClick={fetchCouriers}>↻ Refresh</button>
              </div>
              {courierLoading ? (
                <div className="loading-state"><div className="spinner"></div><p>Loading couriers...</p></div>
              ) : couriersWithStats.length === 0 ? (
                <div className="empty-state"><span className="empty-icon">🚚</span><h3>No Couriers Yet</h3><p>Use the form above to create the first courier account.</p></div>
              ) : (
                <div className="couriers-grid">
                  {couriersWithStats.map(c => (
                    <div key={c.id} className="courier-card">
                      <div className="cc-avatar">{c.fullname?.[0]?.toUpperCase()}</div>
                      <div className="cc-info">
                        <h3 className="cc-name">{c.fullname}</h3>
                        <div className="cc-meta">
                          {c.email      && <span>✉️ {c.email}</span>}
                          {c.phonenumber && <span>📱 {c.phonenumber}</span>}
                        </div>
                        <div className="cc-stats">
                          <div className="cc-stat"><span className="cc-stat-num cc-active">{c.activeCount}</span><span className="cc-stat-label">On Delivery</span></div>
                          <div className="cc-stat-divider" />
                          <div className="cc-stat"><span className="cc-stat-num cc-done">{c.deliveredCount}</span><span className="cc-stat-label">Delivered</span></div>
                          <div className="cc-stat-divider" />
                          <div className="cc-stat"><span className="cc-stat-num cc-total">{c.activeCount + c.deliveredCount}</span><span className="cc-stat-label">Total</span></div>
                        </div>
                      </div>
                      <div className="cc-actions">
                        <button className="action-button delete" onClick={() => deleteCourier(c.id, c.fullname)}><span>🗑️</span>Remove</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {unassignedOrders.length > 0 && (
              <div className="list-section">
                <h2 className="section-header">
                  <span className="header-icon">⚡</span>
                  Needs Courier Assignment
                  <span className="needs-count">{unassignedOrders.length}</span>
                </h2>
                <p className="courier-form-hint">These orders are paid and waiting for a courier.</p>
                <div className="orders-list">
                  {unassignedOrders.map(og => (
                    <div key={og.id} className="order-card order-card-needs-courier">
                      <div className="order-header">
                        <div className="customer-info">
                          <div className="customer-name-row">
                            <div className="order-avatar">{og.cust_name?.[0]?.toUpperCase() || "?"}</div>
                            <div>
                              <h3>{og.cust_name}</h3>
                              <div className="customer-details">
                                <span>📱 {og.cust_phone}</span>
                                <span>📍 {og.location}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <span className={`status ${og.status?.toLowerCase()}`}>{og.status}</span>
                      </div>
                      <div className="order-footer" style={{ marginTop: 0 }}>
                        <div className="order-total"><span>Total:</span><strong>${og.totalAmount.toFixed(2)}</strong></div>
                        <div className="order-actions-row">
                          <button className="view-details-btn" onClick={() => setDetailsModal(og)}>👁 View Details</button>
                          <button className="assign-courier-btn assign-courier-btn-urgent" onClick={() => openAssignModal(og)}>🚚 Assign Courier</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "cashout" && (
          <div className="cashout-section">
            <h2 className="cashout-title"><span>💸</span> Cashout</h2>
            <p className="cashout-subtitle">Transfer money directly to any MTN or Airtel Rwanda mobile money number.</p>
            {cashoutStatus === "successful" ? (
              <div className="cashout-success">
                <div className="cashout-success-icon">🎉</div>
                <h3>Transfer Successful!</h3>
                <p>Money has been sent to <strong>{cashout.phone}</strong></p>
                <p className="cashout-ref">Reference: {cashoutRef}</p>
                <button className="cashout-reset-btn" onClick={resetCashout}>Make Another Transfer</button>
              </div>
            ) : (
              <div className="cashout-form">
                <div className="cashout-field">
                  <label>📱 Recipient Phone Number <span className="required">*</span></label>
                  <input type="tel" placeholder="078xxxxxxx" value={cashout.phone} onChange={e => { setCashout({ ...cashout, phone: e.target.value }); setCashoutError(""); }} disabled={cashoutStatus === "loading"} />
                  <small>MTN or Airtel Rwanda number only</small>
                </div>
                <div className="cashout-field">
                  <label>💰 Amount (RWF) <span className="required">*</span></label>
                  <input type="number" placeholder="e.g. 5000" min="100" value={cashout.amount} onChange={e => { setCashout({ ...cashout, amount: e.target.value }); setCashoutError(""); }} disabled={cashoutStatus === "loading"} />
                  <small>Minimum: 100 RWF</small>
                </div>
                {cashoutError && <div className="cashout-error">⚠️ {cashoutError}</div>}
                {cashoutStatus === "loading" && (
                  <div className="cashout-pending">
                    <div className="cashout-spinner"></div>
                    <div>
                      <p>⏳ Sending {Number(cashout.amount).toLocaleString()} RWF to {cashout.phone}...</p>
                      <p style={{ fontSize: "0.8rem", opacity: 0.8, marginTop: 4 }}>Ref: {cashoutRef}</p>
                    </div>
                  </div>
                )}
                {cashoutStatus !== "loading" && (
                  <button className="cashout-send-btn" onClick={handleCashout} disabled={!cashout.phone || !cashout.amount}>
                    💸 Send {cashout.amount ? `${Number(cashout.amount).toLocaleString()} RWF` : "Money"}
                  </button>
                )}
                {cashoutStatus === "failed" && (
                  <button className="cashout-retry-btn" onClick={resetCashout}>🔄 Reset & Try Again</button>
                )}
              </div>
            )}
          </div>
        )}

          </main>
        </div>
      </div>

      <style>{`
        * { margin:0; padding:0; box-sizing:border-box; }
        html { -webkit-text-size-adjust:100%; }
        .dashboard-container { max-width:1400px; margin:0 auto; padding:24px; background:#f3f4f6; min-height:100vh; min-height:100dvh; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; }

        .order-filter-bar { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:20px; -webkit-overflow-scrolling:touch; }
        .ofb-btn { display:flex; align-items:center; gap:6px; padding:8px 16px; border-radius:20px; border:1px solid #e5e7eb; background:#f3f4f6; color:#6b7280; font-size:13px; font-weight:600; cursor:pointer; transition:all .2s; white-space:nowrap; }
        .ofb-btn:hover, .ofb-btn.active { border-color:#111827; background:#f3f4f6; color:#111827; }
        .ofb-btn.ofb-pending.active, .ofb-btn.ofb-pending:hover   { background:#f9fafb; color:#111827; border-color:#e5e7eb; }
        .ofb-btn.ofb-paid.active, .ofb-btn.ofb-paid:hover         { background:#f3f4f6; color:#111827; border-color:#e5e7eb; }
        .ofb-btn.ofb-assigned.active, .ofb-btn.ofb-assigned:hover { background:#f3f4f6; color:#111827; border-color:#d1d5db; }
        .ofb-btn.ofb-delivered.active, .ofb-btn.ofb-delivered:hover { background:#f0fdf4; color:#166534; border-color:#86efac; }
        .ofb-count { background:rgba(0,0,0,.08); padding:1px 7px; border-radius:10px; font-size:11px; }

        /* ── Order card: customer name row ── */
        .customer-name-row { display:flex; align-items:center; gap:12px; }
        .order-avatar { width:40px; height:40px; border-radius:12px; background:#111827; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:16px; font-weight:700; flex-shrink:0; }

        /* ── Products preview chips ── */
        .order-items-preview { background:white; border-radius:12px; padding:12px 14px; margin-bottom:16px; border:1px solid #e5e7eb; }
        .order-items-preview-label { font-size:12px; font-weight:700; color:#6b7280; text-transform:uppercase; letter-spacing:.5px; margin-bottom:10px; }
        .order-items-chips { display:flex; flex-wrap:wrap; gap:8px; }
        .order-item-chip { display:flex; align-items:center; gap:6px; background:#f3f4f6; border:1px solid #e5e7eb; border-radius:20px; padding:5px 12px; font-size:13px; }
        .chip-name { font-weight:600; color:#111827; }
        .chip-qty { color:#6b7280; font-size:12px; }
        .chip-price { color:#059669; font-weight:700; font-size:12px; }
        .chip-more { color:#111827; font-weight:700; background:#f3f4f6; border-color:#e5e7eb; }

        /* ── View Details button ── */
        .view-details-btn { background:#111827; color:white; border:none; padding:10px 18px; border-radius:10px; font-weight:600; font-size:13px; cursor:pointer; transition:all .2s; display:flex; align-items:center; gap:6px; }
        .view-details-btn:hover { transform:translateY(-1px); box-shadow:0 5px 15px rgba(17,24,39,0.21); }

        .mark-delivered-btn { background:#16a34a; color:white; border:none; padding:10px 18px; border-radius:10px; font-weight:600; font-size:13px; cursor:pointer; transition:all .2s; }
        .mark-delivered-btn:hover { transform:translateY(-1px); box-shadow:0 5px 15px rgba(22,163,74,.3); }

        /* ── Details modal ── */
        .details-modal-box { max-width:560px !important; }
        .details-modal-body { padding:20px 24px; max-height:65vh; overflow-y:auto; -webkit-overflow-scrolling:touch; }
        .details-modal-body::-webkit-scrollbar { width:4px; }
        .details-modal-body::-webkit-scrollbar-track { background:#f3f4f6; border-radius:4px; }
        .details-modal-body::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:4px; }

        .details-customer-card { display:flex; align-items:center; gap:14px; background:#f3f4f6; border:1px solid #e5e7eb; border-radius:14px; padding:14px 16px; margin-bottom:16px; flex-wrap:wrap; }
        .details-customer-avatar { width:48px; height:48px; border-radius:14px; background:#111827; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:20px; font-weight:700; flex-shrink:0; }
        .details-customer-info { flex:1; min-width:150px; }
        .details-customer-info h4 { font-size:16px; font-weight:700; color:#111827; margin-bottom:6px; }
        .details-customer-meta { display:flex; flex-direction:column; gap:3px; font-size:12px; color:#6b7280; }
        .details-status-badge { flex-shrink:0; }

        .details-meta-row { display:flex; gap:10px; margin-bottom:16px; flex-wrap:wrap; }
        .details-meta-item { flex:1; min-width:110px; background:#f3f4f6; border:1px solid #e5e7eb; border-radius:10px; padding:10px 14px; display:flex; flex-direction:column; gap:4px; }
        .details-meta-label { font-size:11px; font-weight:700; color:#6b7280; text-transform:uppercase; letter-spacing:.5px; }
        .details-meta-value { font-size:13px; font-weight:600; color:#111827; word-break:break-word; }
        .courier-highlight { color:#111827; }

        .details-section-label { font-size:12px; font-weight:700; color:#6b7280; text-transform:uppercase; letter-spacing:.5px; margin-bottom:10px; }
        .details-items-list { background:#f3f4f6; border:1px solid #e5e7eb; border-radius:12px; overflow:hidden; margin-bottom:4px; }
        .details-items-header { display:grid; grid-template-columns:1fr 40px 70px 70px; gap:6px; padding:10px 12px; background:#f3f4f6; border-bottom:1px solid #e5e7eb; font-size:10px; font-weight:700; color:#6b7280; text-transform:uppercase; letter-spacing:.3px; }
        .details-items-header span:not(:first-child) { text-align:right; }
        .details-item-row { display:grid; grid-template-columns:1fr 40px 70px 70px; gap:6px; padding:11px 12px; border-bottom:1px solid #e5e7eb; align-items:center; transition:background .15s; }
        .details-item-row:last-of-type { border-bottom:none; }
        .details-item-row:hover { background:#f3f4f6; }
        .details-item-name { display:flex; align-items:center; gap:8px; font-size:13px; font-weight:600; color:#111827; min-width:0; }
        .details-item-name span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .details-item-dot { width:8px; height:8px; border-radius:50%; background:#111827; flex-shrink:0; }
        .details-item-qty  { font-size:12px; color:#6b7280; text-align:right; }
        .details-item-price { font-size:12px; color:#6b7280; text-align:right; }
        .details-item-subtotal { font-size:13px; font-weight:700; color:#059669; text-align:right; }
        .details-items-total { display:flex; justify-content:space-between; align-items:center; padding:12px 14px; background:white; border-top:2px solid #e5e7eb; font-size:14px; font-weight:700; color:#111827; }
        .details-total-amount { font-size:18px; font-weight:800; color:#111827; }

        .details-modal-footer { display:flex; gap:8px; padding:14px 24px; border-top:1px solid #e5e7eb; background:#f3f4f6; flex-wrap:wrap; }
        .details-modal-footer .assign-courier-btn,
        .details-modal-footer .mark-delivered-btn,
        .details-modal-footer .update-status-button { flex:1; min-width:120px; justify-content:center; }
        .details-modal-footer .modal-cancel-btn { flex:0 0 auto; min-width:80px; }

        .notification { display:flex; align-items:center; gap:12px; padding:16px 20px; border-radius:12px; margin-bottom:20px; animation:slideIn .3s ease; }
        @keyframes slideIn { from{opacity:0;transform:translateY(-10px)} to{opacity:1;transform:translateY(0)} }
        .notification.error   { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; }
        .notification.success { background:#f0fdf4; border:1px solid #bbf7d0; color:#16a34a; }
        .tab-badge { background:#ef4444; color:white; font-size:11px; font-weight:700; padding:2px 7px; border-radius:20px; margin-left:2px; }
        .section-header { display:flex; align-items:center; gap:10px; font-size:20px; font-weight:700; color:#111827; margin-bottom:20px; flex-wrap:wrap; }
        .header-icon { font-size:24px; }
        .form-section,.list-section { background:white; border-radius:20px; padding:24px; margin-bottom:32px; box-shadow:0 4px 20px rgba(0,0,0,.05); border:1px solid #e5e7eb; }
        .form-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:20px; margin-bottom:24px; }
        .form-field { display:flex; flex-direction:column; gap:8px; min-width:0; }
        .form-field.full-width { grid-column:1/-1; }
        .form-field label { font-weight:600; color:#4b5563; font-size:14px; }
        .required { color:#ef4444; margin-left:4px; }
        .form-field input,.form-field textarea,.category-select { padding:12px 16px; border:2px solid #e5e7eb; border-radius:12px; font-size:16px; transition:all .2s; background:#f3f4f6; width:100%; }
        .form-field input:focus,.form-field textarea:focus,.category-select:focus { outline:none; border-color:#D4AF37; background:white; box-shadow:0 0 0 3px rgba(212,175,55,.1); }
        .category-select { appearance:none; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 12px center; background-color:#f3f4f6; }
        .file-upload { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
        .file-upload input[type="file"] { display:none; }
        .file-button { background:#111827; color:#ffffff; padding:10px 16px; border-radius:10px; font-size:13px; font-weight:600; cursor:pointer; white-space:nowrap; }
        .file-button.small { padding:8px 12px; font-size:12px; }
        .file-button:hover { background:#111827; }
        .file-name { color:#6b7280; font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:100%; }
        .submit-button { display:flex; align-items:center; justify-content:center; gap:8px; background:#111827; color:#ffffff; border:none; padding:14px 24px; border-radius:12px; font-weight:600; font-size:15px; cursor:pointer; transition:all .2s; width:100%; }
        .submit-button:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 10px 20px rgba(17,24,39,0.18); }
        .submit-button:disabled { opacity:.7; cursor:not-allowed; }
        .submit-button-loading { background:#9ca3af !important; }
        .loading-state { text-align:center; padding:60px 20px; color:#6b7280; }
        .spinner { width:40px; height:40px; border:3px solid #e5e7eb; border-top-color:#111827; border-radius:50%; margin:0 auto 16px; animation:spin 1s linear infinite; }
        @keyframes spin { to{transform:rotate(360deg)} }
        .empty-state { text-align:center; padding:60px 20px; background:#f3f4f6; border-radius:16px; border:2px dashed #e5e7eb; }
        .empty-icon { font-size:48px; display:block; margin-bottom:16px; }
        .empty-state h3 { color:#111827; margin-bottom:8px; }
        .empty-state p { color:#6b7280; }
        .product-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(350px,1fr)); gap:20px; }
        .product-card { background:#f3f4f6; border-radius:16px; padding:20px; border:1px solid #e5e7eb; transition:all .2s; min-width:0; }
        .product-actions { display:flex; gap:10px; width:100%; }
        .action-button { flex:1; display:flex; align-items:center; justify-content:center; gap:6px; padding:10px; border:none; border-radius:10px; font-weight:600; font-size:13px; cursor:pointer; transition:all .2s; }
        .action-button.edit   { background:#e5e7eb; color:#111827; }
        .action-button.edit:hover   { background:#e5e7eb; transform:translateY(-1px); }
        .action-button.delete { background:#fee2e2; color:#dc2626; }
        .action-button.delete:hover { background:#fecaca; transform:translateY(-1px); }

        /* ── Edit product form (improved) ── */
        .edit-form { background:white; border-radius:14px; padding:18px; border:1px solid #e5e7eb; }
        .edit-form h3 { margin-bottom:16px; color:#111827; font-size:16px; display:flex; align-items:center; gap:8px; }
        .edit-form h3::before { content:"✏️"; font-size:15px; }
        .edit-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:18px; }
        .edit-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
        .edit-field.full-width { grid-column:1/-1; }
        .edit-field-label { font-size:12px; font-weight:700; color:#6b7280; text-transform:uppercase; letter-spacing:.3px; }
        .edit-grid input,.edit-grid select,.edit-grid textarea { padding:11px 12px; border:2px solid #e5e7eb; border-radius:10px; font-size:15px; width:100%; background:#f3f4f6; transition:all .2s; }
        .edit-grid input:focus,.edit-grid select:focus,.edit-grid textarea:focus { outline:none; border-color:#D4AF37; background:white; box-shadow:0 0 0 3px rgba(212,175,55,.1); }
        .edit-grid textarea { resize:vertical; }
        .edit-actions { display:flex; gap:10px; }
        .save-button,.cancel-button { flex:1; padding:12px; border:none; border-radius:10px; font-weight:600; font-size:14px; cursor:pointer; transition:all .2s; }
        .save-button   { background:#059669; color:white; }
        .save-button:hover   { background:#059669; transform:translateY(-1px); }
        .cancel-button { background:#f3f4f6; color:#6b7280; }
        .cancel-button:hover { background:#e5e7eb; transform:translateY(-1px); }
        .orders-list { display:flex; flex-direction:column; gap:16px; }

        .order-card { background:#f3f4f6; border-radius:16px; padding:20px; border:1px solid #e5e7eb; transition:all .3s ease; min-width:0; }
        .order-card-needs-courier { border-color:#111827 !important; background:#f9fafb !important; }
        .order-card-assigned      { border-color:#d1d5db !important; background:#f3f4f6 !important; }
        .order-card-delivered     { border-color:#86efac !important; background:#f0fdf4 !important; opacity:.92; }

        .order-header { display:flex; justify-content:space-between; align-items:flex-start; padding-bottom:16px; border-bottom:2px solid #e5e7eb; margin-bottom:16px; gap:10px; flex-wrap:wrap; }
        .customer-info { min-width:0; flex:1; }
        .customer-info h3 { font-size:16px; font-weight:700; color:#111827; margin-bottom:8px; word-break:break-word; }
        .customer-details { display:flex; flex-wrap:wrap; gap:10px 16px; font-size:13px; color:#6b7280; }
        .assigned-courier-badge { background:#f3f4f6; color:#111827; padding:3px 10px; border-radius:20px; font-size:12px; font-weight:600; border:1px solid #d1d5db; }
        .order-status-badge .status { display:inline-block; padding:6px 14px; border-radius:30px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; }
        .status { display:inline-block; padding:6px 14px; border-radius:30px; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; }
        .status.delivered { background:#dcfce7; color:#166534; }
        .status.paid { background:#e5e7eb; color:#374151; }
        .status.pending { background:#f3f4f6; color:#111827; }
        .status.assigned { background:#d1d5db; color:#111827; }

        .order-status-bar { display:flex; align-items:center; gap:10px; border-radius:10px; padding:10px 14px; margin-bottom:14px; font-size:13px; font-weight:600; flex-wrap:wrap; }
        .order-status-bar-assigned  { background:#f3f4f6; border:1px solid #d1d5db; color:#111827; }
        .order-status-bar-delivered { background:#dcfce7; border:1px solid #86efac; color:#166534; justify-content:center; }
        .osb-pulse-dot { width:9px; height:9px; border-radius:50%; background:#111827; flex-shrink:0; animation:osbPulse 1.8s ease infinite; }
        @keyframes osbPulse { 0%{box-shadow:0 0 0 0 rgba(212,175,55,.5)} 70%{box-shadow:0 0 0 7px rgba(212,175,55,0)} 100%{box-shadow:0 0 0 0 rgba(212,175,55,0)} }
        .osb-courier-name { margin-left:auto; background:white; padding:3px 10px; border-radius:20px; font-size:12px; border:1px solid #d1d5db; white-space:nowrap; }

        .order-footer { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
        .order-total { display:flex; align-items:baseline; gap:10px; }
        .order-total span   { color:#6b7280; font-size:14px; }
        .order-total strong { font-size:20px; font-weight:800; color:#111827; }
        .order-actions-row { display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
        .update-status-button { background:#374151; color:#ffffff; border:none; padding:10px 20px; border-radius:10px; font-weight:600; font-size:13px; cursor:pointer; transition:all .2s; }
        .update-status-button:hover { transform:translateY(-1px); box-shadow:0 5px 15px rgba(17,24,39,0.18); }
        .assign-courier-btn { background:#111827; color:#ffffff; border:none; padding:10px 18px; border-radius:10px; font-weight:600; font-size:13px; cursor:pointer; transition:all .2s; }
        .assign-courier-btn:hover { transform:translateY(-1px); box-shadow:0 5px 15px rgba(17,24,39,0.18); }
        .assign-courier-btn-urgent { background:#111827 !important; animation:urgentPulse 2s infinite; }
        @keyframes urgentPulse { 0%,100%{box-shadow:0 0 0 0 rgba(212,175,55,.4)} 50%{box-shadow:0 0 0 6px rgba(212,175,55,0)} }
        .unassigned-banner { display:flex; align-items:center; gap:10px; background:#f9fafb; border:1px solid #e5e7eb; border-radius:12px; padding:12px 16px; margin-bottom:20px; font-size:14px; color:#111827; font-weight:600; flex-wrap:wrap; }
        .courier-form-hint { color:#6b7280; font-size:13px; margin-bottom:20px; background:#f3f4f6; padding:12px 16px; border-radius:10px; border-left:4px solid #111827; line-height:1.5; }
        .courier-form-error { background:#fef2f2; border:1px solid #fecaca; color:#dc2626; padding:12px 16px; border-radius:10px; font-size:13px; font-weight:600; margin-bottom:16px; }
        .courier-form-ok    { background:#f0fdf4; border:1px solid #bbf7d0; color:#16a34a; padding:12px 16px; border-radius:10px; font-size:13px; font-weight:600; margin-bottom:16px; }
        .btn-spinner-dark { width:18px; height:18px; border:2px solid rgba(255,255,255,.3); border-top-color:white; border-radius:50%; animation:spin 1s linear infinite; display:inline-block; }
        .couriers-list-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; gap:10px; flex-wrap:wrap; }
        .cd-refresh-small { background:white; border:1px solid #e5e7eb; color:#111827; padding:7px 14px; border-radius:20px; font-size:13px; font-weight:600; cursor:pointer; transition:all .2s; }
        .cd-refresh-small:hover { background:#f3f4f6; border-color:#111827; }
        .couriers-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(340px,1fr)); gap:16px; }
        .courier-card { background:#f3f4f6; border-radius:16px; padding:20px; border:1px solid #e5e7eb; display:flex; align-items:center; gap:16px; transition:all .2s; flex-wrap:wrap; }
        .courier-card:hover { transform:translateY(-2px); box-shadow:0 8px 20px rgba(0,0,0,.06); border-color:#d1d5db; }
        .cc-avatar { width:52px; height:52px; border-radius:16px; flex-shrink:0; background:#111827; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:20px; font-weight:700; }
        .cc-info { flex:1; min-width:150px; }
        .cc-name { font-size:15px; font-weight:700; color:#111827; margin-bottom:6px; word-break:break-word; }
        .cc-meta { display:flex; flex-direction:column; gap:3px; font-size:12px; color:#6b7280; margin-bottom:12px; }
        .cc-meta span { word-break:break-word; }
        .cc-stats { display:flex; align-items:center; gap:8px; }
        .cc-stat { display:flex; flex-direction:column; align-items:center; min-width:48px; }
        .cc-stat-num { font-size:18px; font-weight:800; }
        .cc-stat-label { font-size:10px; color:#6b7280; font-weight:600; text-transform:uppercase; }
        .cc-stat-divider { width:1px; height:28px; background:#e5e7eb; }
        .cc-active { color:#111827; }
        .cc-done   { color:#059669; }
        .cc-total  { color:#111827; }
        .cc-actions { display:flex; flex-direction:column; }
        .needs-count { background:#ef4444; color:white; font-size:12px; font-weight:700; padding:2px 8px; border-radius:20px; margin-left:8px; }
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.55); backdrop-filter:blur(4px); z-index:1000; display:flex; align-items:center; justify-content:center; padding:16px; animation:fadeIn .2s ease; }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        .modal-box { background:white; border-radius:20px; width:100%; max-width:480px; max-height:90vh; max-height:90dvh; box-shadow:0 25px 60px rgba(0,0,0,.25); animation:slideUp .25s ease; overflow:hidden; display:flex; flex-direction:column; }
        @keyframes slideUp { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:translateY(0)} }
        .modal-header { display:flex; justify-content:space-between; align-items:center; padding:18px 20px; background:#1f2937; flex-shrink:0; }
        .modal-title-row { display:flex; align-items:center; gap:10px; }
        .modal-icon { font-size:22px; }
        .modal-header h3 { color:white; font-size:18px; font-weight:700; }
        .modal-close { background:rgba(255,255,255,.1); border:none; color:white; width:32px; height:32px; border-radius:8px; font-size:16px; cursor:pointer; transition:all .2s; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .modal-close:hover { background:rgba(255,255,255,.2); }
        .modal-body { padding:20px; overflow-y:auto; -webkit-overflow-scrolling:touch; }
        .modal-order-info { background:#f3f4f6; border-radius:12px; padding:14px; margin-bottom:18px; border:1px solid #e5e7eb; }
        .modal-order-customer { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
        .modal-order-avatar { width:40px; height:40px; border-radius:12px; background:#111827; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:16px; font-weight:700; flex-shrink:0; }
        .modal-order-customer > div { display:flex; flex-direction:column; gap:3px; min-width:0; }
        .modal-order-customer strong { font-size:15px; color:#111827; }
        .modal-order-customer span  { font-size:12px; color:#6b7280; word-break:break-word; }
        .modal-section-label { font-size:12px; font-weight:700; color:#6b7280; text-transform:uppercase; letter-spacing:.5px; margin-bottom:10px; }
        .modal-no-couriers { text-align:center; padding:24px; background:#f3f4f6; border-radius:12px; color:#6b7280; font-size:14px; }
        .modal-no-couriers span { font-size:2rem; display:block; margin-bottom:8px; }
        .courier-options { display:flex; flex-direction:column; gap:8px; max-height:260px; overflow-y:auto; padding-right:4px; -webkit-overflow-scrolling:touch; }
        .courier-options::-webkit-scrollbar { width:4px; }
        .courier-options::-webkit-scrollbar-track { background:#f3f4f6; border-radius:4px; }
        .courier-options::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:4px; }
        .courier-option { display:flex; align-items:center; gap:12px; padding:12px 14px; border:2px solid #e5e7eb; border-radius:12px; cursor:pointer; transition:all .2s; position:relative; flex-wrap:wrap; }
        .courier-option input { display:none; }
        .courier-option:hover  { border-color:#d1d5db; background:#f3f4f6; }
        .courier-option.selected { border-color:#111827; background:#f3f4f6; }
        .co-avatar { width:38px; height:38px; border-radius:10px; background:#111827; display:flex; align-items:center; justify-content:center; color:#ffffff; font-size:15px; font-weight:700; flex-shrink:0; }
        .co-info { flex:1; display:flex; flex-direction:column; gap:2px; min-width:100px; }
        .co-info strong { font-size:14px; color:#111827; word-break:break-word; }
        .co-info span   { font-size:12px; color:#6b7280; word-break:break-word; }
        .co-stats { display:flex; flex-direction:column; gap:2px; align-items:flex-end; }
        .co-stat { font-size:11px; font-weight:600; padding:2px 8px; border-radius:20px; white-space:nowrap; }
        .co-stat.active { background:#f3f4f6; color:#111827; }
        .co-stat.done   { background:#dcfce7; color:#166534; }
        .co-check { background:#111827; color:#ffffff; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; flex-shrink:0; }
        .modal-footer { display:flex; gap:10px; padding:16px 20px; border-top:1px solid #e5e7eb; background:#f3f4f6; flex-shrink:0; }
        .modal-cancel-btn { flex:1; padding:12px; border:2px solid #e5e7eb; border-radius:12px; background:white; color:#6b7280; font-weight:600; font-size:14px; cursor:pointer; transition:all .2s; }
        .modal-cancel-btn:hover { background:#f3f4f6; border-color:#d1d5db; }
        .modal-confirm-btn { flex:2; padding:12px; background:#111827; color:#ffffff; border:none; border-radius:12px; font-weight:700; font-size:14px; cursor:pointer; transition:all .2s; display:flex; align-items:center; justify-content:center; gap:8px; }
        .modal-confirm-btn:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 6px 16px rgba(17,24,39,0.18); }
        .modal-confirm-btn:disabled { background:#9ca3af; cursor:not-allowed; transform:none; }
        .btn-spinner { width:16px; height:16px; border:2px solid rgba(255,255,255,.3); border-top-color:white; border-radius:50%; animation:spin 1s linear infinite; }
        .cashout-section { background:#111827; border-radius:20px; padding:28px; margin-bottom:24px; box-shadow:0 10px 30px rgba(0,0,0,.15); }
        .cashout-title { display:flex; align-items:center; gap:10px; font-size:22px; font-weight:700; color:white; margin-bottom:8px; }
        .cashout-subtitle { color:#6b7280; font-size:14px; margin-bottom:24px; }
        .cashout-form { display:grid; grid-template-columns:1fr 1fr; gap:20px; align-items:end; }
        .cashout-field { display:flex; flex-direction:column; gap:8px; min-width:0; }
        .cashout-field label { font-weight:600; color:#e5e7eb; font-size:14px; }
        .cashout-field input { padding:14px 16px; border:2px solid rgba(255,255,255,.15); border-radius:12px; font-size:16px; background:rgba(255,255,255,.08); color:white; transition:all .2s; outline:none; width:100%; }
        .cashout-field input::placeholder { color:#6b7280; }
        .cashout-field input:focus { border-color:#D4AF37; background:rgba(255,255,255,.12); box-shadow:0 0 0 3px rgba(212,175,55,.2); }
        .cashout-field input:disabled { opacity:.5; cursor:not-allowed; }
        .cashout-field small { color:#6b7280; font-size:12px; }
        .cashout-error { grid-column:1/-1; background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.3); color:#fca5a5; padding:12px 16px; border-radius:10px; font-size:13px; font-weight:600; }
        .cashout-pending { grid-column:1/-1; display:flex; align-items:center; gap:14px; background:rgba(17,24,39,.15); border:1px solid rgba(17,24,39,.3); padding:14px 16px; border-radius:10px; color:#111827; font-weight:600; font-size:14px; flex-wrap:wrap; }
        .cashout-spinner { width:24px; height:24px; border:3px solid rgba(17,24,39,.3); border-top-color:#111827; border-radius:50%; animation:spin 1s linear infinite; flex-shrink:0; }
        .cashout-send-btn { grid-column:1/-1; background:#111827; color:#ffffff; border:none; padding:16px; border-radius:12px; font-weight:700; font-size:16px; cursor:pointer; transition:all .2s; }
        .cashout-send-btn:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 8px 20px rgba(17,24,39,0.22); }
        .cashout-send-btn:disabled { background:#4b5563; cursor:not-allowed; transform:none; }
        .cashout-retry-btn { grid-column:1/-1; background:rgba(239,68,68,.2); border:1px solid rgba(239,68,68,.3); color:#fca5a5; padding:12px; border-radius:10px; font-weight:600; font-size:14px; cursor:pointer; transition:all .2s; }
        .cashout-retry-btn:hover { background:rgba(239,68,68,.3); }
        .cashout-success { text-align:center; padding:20px; }
        .cashout-success-icon { font-size:3rem; margin-bottom:12px; }
        .cashout-success h3 { color:white; font-size:1.3rem; font-weight:700; margin-bottom:8px; }
        .cashout-success p { color:#6b7280; font-size:14px; margin-bottom:4px; }
        .cashout-success strong { color:white; }
        .cashout-ref { font-size:12px !important; opacity:.7; margin-top:4px !important; }
        .cashout-reset-btn { margin-top:16px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.2); color:white; padding:10px 24px; border-radius:10px; font-weight:600; cursor:pointer; transition:all .2s; }
        .cashout-reset-btn:hover { background:rgba(255,255,255,.2); }
        .revenue-summary { background:#111827; border-radius:20px; padding:24px; color:white; }
        .summary-header { display:flex; align-items:center; gap:10px; font-size:18px; margin-bottom:20px; }
        .summary-content { display:flex; flex-direction:column; gap:20px; }
        .total-revenue { display:flex; justify-content:space-between; align-items:center; padding:16px; background:rgba(255,255,255,.1); border-radius:16px; gap:10px; flex-wrap:wrap; }
        .revenue-label  { font-size:14px; opacity:.8; }
        .revenue-amount { font-size:32px; font-weight:800; }
        .revenue-breakdown { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; }
        .revenue-item { display:flex; flex-direction:column; gap:6px; padding:16px; background:rgba(255,255,255,.1); border-radius:12px; text-align:center; transition:transform .2s; min-width:0; }
        .revenue-item:hover { transform:translateY(-2px); background:rgba(255,255,255,.15); }
        .revenue-item span   { font-size:12px; opacity:.8; }
        .revenue-item strong { font-size:18px; font-weight:700; }
        .revenue-item.pending  strong { color:#111827; }
        .revenue-item.paid     strong { color:#111827; }
        .revenue-item.delivered strong { color:#34d399; }
        .orders-count { text-align:center; font-size:13px; opacity:.7; padding-top:12px; border-top:1px solid rgba(255,255,255,.1); }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — LARGE / IN-BETWEEN DESKTOP
            (small laptops, split-screen windows — grids with fixed
            minmax() widths can start overflowing before 900px)
        ══════════════════════════════════════════════════════ */
        @media (max-width:1200px) {
          .product-grid   { grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); }
          .couriers-grid  { grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); }
          .dashboard-container { padding:20px; }
        }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — TABLET
        ══════════════════════════════════════════════════════ */
        @media (max-width:900px) {
          .product-grid { grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); }
          .couriers-grid { grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); }
          .cashout-form { grid-template-columns:1fr; gap:16px; }
          .cashout-send-btn,.cashout-retry-btn,.cashout-error,.cashout-pending { grid-column:1; }
        }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — MOBILE
        ══════════════════════════════════════════════════════ */
        @media (max-width:768px) {
          .dashboard-container { padding:12px; }

          .tab-badge { position:absolute; top:2px; right:2px; margin-left:0; }

          .section-header { font-size:17px; }
          .header-icon { font-size:20px; }
          .form-section,.list-section { padding:16px; border-radius:16px; margin-bottom:20px; }

          .form-grid { grid-template-columns:1fr; gap:14px; }
          .form-field input,.form-field textarea,.category-select { padding:12px 14px; }

          .order-filter-bar { overflow-x:auto; flex-wrap:nowrap; padding-bottom:4px; margin:0 -12px 16px; padding-left:12px; padding-right:12px; }
          .ofb-btn { flex-shrink:0; padding:8px 14px; font-size:12px; }

          .product-grid { grid-template-columns:1fr; gap:14px; }
          .product-card { padding:14px; border-radius:14px; }

          /* ── Edit product form on mobile ── */
          .edit-form { padding:14px; }
          .edit-grid { grid-template-columns:1fr; gap:12px; }
          .edit-grid input, .edit-grid select, .edit-grid textarea { padding:12px 14px; font-size:16px; }
          .edit-actions { flex-direction:column; gap:8px; }
          .save-button, .cancel-button { padding:13px; font-size:15px; }
          .file-upload { flex-direction:row; }
          .file-name { max-width:140px; }

          .orders-list { gap:12px; }
          .order-card { padding:14px; border-radius:14px; }
          .order-header { padding-bottom:12px; margin-bottom:12px; }
          .order-avatar { width:36px; height:36px; font-size:14px; }
          .customer-info h3 { font-size:14px; }
          .customer-details { font-size:12px; gap:6px 12px; }
          .order-status-badge .status, .status { padding:5px 10px; font-size:10px; }

          .order-items-preview { padding:10px 12px; }
          .order-item-chip { padding:4px 10px; font-size:12px; }

          .order-footer { flex-direction:column; align-items:stretch; gap:12px; }
          .order-total { justify-content:space-between; }
          .order-actions-row { flex-direction:column; }
          .assign-courier-btn,.view-details-btn,.mark-delivered-btn,.update-status-button { width:100%; text-align:center; justify-content:center; padding:12px; }

          .osb-courier-name { margin-left:0; }
          .order-status-bar { justify-content:flex-start; }

          .couriers-grid { grid-template-columns:1fr; gap:12px; }
          .courier-card { padding:14px; flex-wrap:nowrap; }
          .cc-avatar { width:44px; height:44px; font-size:17px; }
          .cc-stats { flex-wrap:wrap; gap:6px; }
          .cc-actions button { width:100%; }
          .couriers-list-header { flex-direction:row; }

          .edit-grid { grid-template-columns:1fr; }

          .modal-overlay { padding:0; align-items:flex-end; }
          .modal-box { max-width:100%; max-height:92vh; max-height:92dvh; border-radius:20px 20px 0 0; animation:slideUpMobile .25s ease; }
          @keyframes slideUpMobile { from{opacity:0;transform:translateY(40px)} to{opacity:1;transform:translateY(0)} }
          .modal-header { padding:16px 16px; }
          .modal-body { padding:16px; }
          .details-modal-body { padding:16px; max-height:60vh; max-height:60dvh; }
          .details-customer-card { padding:12px; }
          .details-meta-row { gap:8px; }
          .details-meta-item { min-width:100px; padding:8px 10px; }
          .details-items-header, .details-item-row { grid-template-columns:1fr 34px 58px 58px; gap:4px; padding:9px 8px; }
          .details-item-name { font-size:12px; gap:5px; }
          .details-item-qty, .details-item-price { font-size:11px; }
          .details-item-subtotal { font-size:12px; }
          .details-modal-footer { flex-direction:column; padding:12px 16px; }
          .details-modal-footer button { width:100%; }

          .courier-option { padding:11px 12px; gap:10px; }
          .co-info { min-width:80px; }

          .cashout-section { padding:18px; border-radius:16px; }
          .cashout-title { font-size:18px; }
          .cashout-form { grid-template-columns:1fr; gap:14px; }
          .cashout-send-btn,.cashout-retry-btn,.cashout-error,.cashout-pending { grid-column:1; }
          .cashout-field input { padding:13px 14px; }

          .revenue-summary { padding:18px; border-radius:16px; }
          .revenue-breakdown { grid-template-columns:1fr; }
          .total-revenue { flex-direction:column; align-items:flex-start; gap:6px; }
          .revenue-amount { font-size:26px; }
        }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — SMALL PHONES
        ══════════════════════════════════════════════════════ */
        @media (max-width:420px) {
          .details-items-header, .details-item-row { grid-template-columns:1fr 28px 50px 50px; }
          .co-stats { align-items:flex-start; flex-direction:row; flex-wrap:wrap; }
        }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — VERY SMALL / NARROW FOLDABLES
            (Galaxy Fold cover screen, smallest Android devices)
        ══════════════════════════════════════════════════════ */
        @media (max-width:340px) {
          .dashboard-container { padding:8px; }
          .form-section,.list-section { padding:12px; }
          .file-name { max-width:100px; }
          .details-items-header, .details-item-row { grid-template-columns:1fr 22px 44px 44px; gap:2px; padding:8px 6px; }
          .details-item-qty, .details-item-price { display:none; }
          .co-avatar, .cc-avatar, .order-avatar { width:32px; height:32px; font-size:13px; }
        }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — SHORT / LANDSCAPE VIEWPORTS
            Keeps modals and sticky tabs usable when a phone or
            tablet is rotated sideways.
        ══════════════════════════════════════════════════════ */
        @media (max-height:480px) {
          .modal-overlay { align-items:center; padding:8px; }
          .modal-box, .details-modal-box { max-height:96vh; max-height:96dvh; }
          .modal-body, .details-modal-body { max-height:70vh; max-height:70dvh; padding:12px 16px; }
          .courier-options { max-height:140px; }
          .cashout-section, .revenue-summary { padding:16px; }
        }

        /* ══════════════════════════════════════════════════════
            RESPONSIVE — LARGE / HIGH-DPI DESKTOP
            Give the layout a little more breathing room instead
            of stretching content edge-to-edge on very wide screens.
        ══════════════════════════════════════════════════════ */
        @media (min-width:1800px) {
          .dashboard-container { max-width:1600px; padding:32px; }
        }

        /* ══════════════════════════════════════════════════════
            MODERN THEME — sidebar layout + overview
        ══════════════════════════════════════════════════════ */
        .admin-layout { display:flex; min-height:100vh; min-height:100dvh; background:#f3f4f6; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; color:#111827; }
        .admin-layout button, .admin-layout input, .admin-layout select, .admin-layout textarea { font-family:inherit; }

        .sidebar-dock { position:fixed; top:0; left:0; z-index:900; width:232px; height:100vh; height:100dvh; transform:translateX(-100%); transition:transform .25s; }
        .sidebar-dock.open { transform:none; }
        .sidebar-dock:not(.open) .sidebar { visibility:hidden; }
        .hover-zone { position:absolute; top:0; left:100%; width:24px; height:100%; }
        .sidebar-toggle { position:absolute; top:50%; left:100%; transform:translateY(-50%); width:24px; height:64px; border:none; border-radius:0 12px 12px 0; background:#1f2937; color:#ffffff; font-size:18px; cursor:pointer; box-shadow:4px 0 12px rgba(17,24,39,.2); }
        .sidebar-toggle:hover, .sidebar-toggle:focus-visible { background:#111827; outline:2px solid #D4AF37; }
        .toggle-dot { position:absolute; top:6px; right:5px; width:8px; height:8px; border-radius:50%; background:#ef4444; }
        .main-column { transition:margin-left .25s; }
        @media (min-width:901px) { .admin-layout.pinned .main-column { margin-left:232px; } }
        @media (hover:none) { .hover-zone { display:none; } }
        .sidebar { width:100%; height:100%; transition:visibility .25s; overflow-y:auto; display:flex; flex-direction:column; gap:22px; padding:20px 12px; background:#1f2937; color:#e5e7eb; }
        .brand { display:flex; align-items:center; gap:10px; padding:0 8px; }
        .brand-logo { width:42px; height:42px; border-radius:12px; display:grid; place-items:center; color:#ffffff; background:#374151; }
        .brand strong { display:block; color:white; font-size:20px; }
        .brand span { font-size:10px; opacity:.8; }
        .side-nav { display:flex; flex-direction:column; gap:4px; }
        .side-link { display:flex; align-items:center; gap:14px; width:100%; padding:13px 16px; border:none; border-radius:12px; background:transparent; color:#e5e7eb; font-size:14px; font-weight:500; text-align:left; cursor:pointer; transition:background .2s; }
        .side-link:hover { background:rgba(255,255,255,.08); }
        .side-link.active { background:#111827; color:#ffffff; box-shadow:inset 3px 0 0 #D4AF37; }
        .side-link .tab-badge { margin-left:auto; }
        .side-footer { margin-top:auto; border-top:1px solid rgba(255,255,255,.12); padding-top:14px; display:flex; flex-direction:column; gap:10px; }
        .side-user { display:flex; align-items:center; gap:10px; padding:0 8px; }
        .side-user-info { min-width:0; }
        .side-user-info strong { display:block; color:white; font-size:14px; }
        .side-user-info span { display:block; font-size:12px; overflow:hidden; text-overflow:ellipsis; }
        .user-avatar { width:38px; height:38px; flex-shrink:0; border-radius:50%; display:grid; place-items:center; color:#ffffff; font-weight:700; background:#374151; }

        .main-column { flex:1; min-width:0; }
        .topbar { display:flex; align-items:center; gap:14px; padding:14px 24px; background:#f9fafb; border-bottom:1px solid #e5e7eb; position:sticky; top:0; z-index:10; }
        .topbar h1 { font-size:20px; font-weight:700; }
        .topbar-user { margin-left:auto; display:flex; align-items:center; gap:10px; font-size:14px; font-weight:600; }
        .sidebar-backdrop { display:none; }
        .dashboard-container { min-height:0; background:transparent; }

        .notification { position:fixed; top:80px; right:20px; z-index:1100; max-width:min(380px,calc(100vw - 40px)); box-shadow:0 10px 30px rgba(17,24,39,.15); }

        .greeting { margin-bottom:20px; }
        .greeting h2 { font-size:28px; font-weight:800; }
        .greeting p { color:#6b7280; margin-top:4px; }

        .stats-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:16px; margin-bottom:20px; }
        .stat-card { position:relative; display:flex; gap:14px; align-items:flex-start; padding:18px; background:white; border:1px solid #e5e7eb; border-radius:16px; overflow:hidden; min-width:0; box-shadow:0 4px 16px rgba(17,24,39,.05); }
        .stat-card.violet { --accent:#111827; }
        .stat-card.blue   { --accent:#111827; }
        .stat-card.green  { --accent:#15924a; }
        .stat-card.indigo { --accent:#111827; }
        .stat-icon { width:48px; height:48px; flex-shrink:0; border-radius:50%; display:grid; place-items:center; color:white; background:var(--accent); }
        .stat-content { display:flex; flex-direction:column; min-width:0; }
        .stat-label { font-size:13px; color:#6b7280; }
        .stat-value { font-size:24px; font-weight:800; overflow-wrap:anywhere; }
        .stat-note { font-size:12px; color:#6b7280; margin-top:2px; }
        .sparkline { position:absolute; right:10px; bottom:8px; width:64px; height:24px; color:#111827; opacity:.8; }

        .overview-grid { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1fr); gap:20px; margin-bottom:24px; }
        .panel { background:white; border:1px solid #e5e7eb; border-radius:16px; padding:18px; min-width:0; box-shadow:0 4px 16px rgba(17,24,39,.05); }
        .panel-header { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:18px; flex-wrap:wrap; }
        .panel-header h3 { display:flex; align-items:center; gap:8px; font-size:17px; }
        .panel-header h3 svg { color:#111827; }
        .panel-hint { font-size:12px; color:#6b7280; }
        .panel-empty { color:#6b7280; font-size:14px; text-align:center; padding:30px 0; }
        .link-button { background:none; border:none; color:#111827; font-weight:700; font-size:13px; cursor:pointer; }

        .chart { display:grid; grid-template-columns:48px 1fr; grid-template-rows:220px auto; column-gap:8px; padding-top:12px; }
        .chart-y { display:flex; flex-direction:column; justify-content:space-between; font-size:11px; color:#6b7280; }
        .chart-y span { line-height:0; }
        .chart-plot { position:relative; }
        .chart-plot svg { position:absolute; inset:0; width:100%; height:100%; overflow:visible; }
        .grid-line { stroke:#f3f4f6; stroke-width:1; vector-effect:non-scaling-stroke; }
        .chart-area { fill:rgba(17,24,39,.12); }
        .chart-stroke { fill:none; stroke:#111827; stroke-width:2; vector-effect:non-scaling-stroke; }
        .chart-hit { position:absolute; top:0; bottom:0; transform:translateX(-50%); outline:none; }
        .chart-dot { position:absolute; left:50%; width:10px; height:10px; border-radius:50%; background:#111827; border:2px solid white; transform:translate(-50%,-50%); }
        .chart-tip { position:absolute; left:50%; transform:translate(-50%,calc(-100% - 10px)); background:#111827; color:#ffffff; font-size:12px; font-weight:700; padding:5px 9px; border-radius:8px; white-space:nowrap; opacity:0; pointer-events:none; z-index:1; }
        .chart-hit:hover .chart-tip, .chart-hit:focus .chart-tip { opacity:1; }
        .chart-x { grid-column:2; display:flex; margin-top:10px; font-size:12px; color:#6b7280; }
        .chart-x span { flex:1; text-align:center; }

        .donut-wrap { display:flex; align-items:center; justify-content:center; gap:20px; flex-wrap:wrap; }
        .donut { position:relative; width:170px; height:170px; }
        .donut-center { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
        .donut-center strong { font-size:24px; }
        .donut-center span { font-size:12px; color:#6b7280; }
        .legend { list-style:none; display:flex; flex-direction:column; gap:10px; }
        .legend li { display:flex; gap:10px; align-items:flex-start; }
        .legend i { width:11px; height:11px; border-radius:50%; margin-top:3px; }
        .legend strong, .legend span { display:block; font-size:13px; }
        .legend strong { font-weight:600; }
        .legend span { color:#6b7280; }

        .table-scroll { overflow-x:auto; }
        .orders-table { width:100%; border-collapse:collapse; font-size:13px; }
        .orders-table th { text-align:left; padding:10px; background:#f3f4f6; font-size:12px; white-space:nowrap; }
        .orders-table td { padding:12px 10px; border-bottom:1px solid #f3f4f6; }
        .orders-table .status { padding:5px 10px; font-size:11px; text-transform:none; letter-spacing:0; }
        .status.paid { background:#e5e7eb; color:#374151; }
        .status.pending { background:#f3f4f6; color:#111827; }

        .top-list { list-style:none; }
        .top-list li { display:flex; align-items:center; gap:12px; padding:9px 0; border-bottom:1px solid #f3f4f6; }
        .top-list li:last-child { border-bottom:none; }
        .top-thumb { width:42px; height:42px; flex-shrink:0; border-radius:10px; overflow:hidden; display:grid; place-items:center; background:#f3f4f6; color:#111827; }
        .top-thumb img { width:100%; height:100%; object-fit:cover; }
        .top-info { flex:1; min-width:0; }
        .top-info strong { display:block; font-size:13px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .top-info span { font-size:12px; color:#6b7280; }
        .top-list b { color:#111827; font-size:13px; }

        .orders-table td { white-space:nowrap; }
        .revenue-summary { background:white; color:#111827; border:1px solid #e5e7eb; border-radius:16px; }
        .total-revenue, .revenue-item, .revenue-item:hover { background:#f3f4f6; }
        .orders-count { border-top-color:#e5e7eb; }
        .revenue-item.pending strong { color:#111827; }
        .revenue-item.paid strong { color:#111827; }
        .revenue-item.delivered strong { color:#166534; }
        .view-details-btn { background:#111827; }

        @media (max-width:1200px) {
          .stats-grid { grid-template-columns:1fr 1fr; }
          .overview-grid { grid-template-columns:minmax(0,1fr); }
        }
        @media (max-width:900px) {
          .sidebar-backdrop { display:block; position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:890; }
          .topbar { padding:12px 16px; }
        }
        @media (max-width:600px) {
          .stats-grid { grid-template-columns:1fr; gap:10px; }
          .greeting h2 { font-size:22px; }
          .topbar-user span { display:none; }
        }
      `}</style>
    </>
  );
}