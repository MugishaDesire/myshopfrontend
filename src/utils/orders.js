const STATUS_PRIORITY = { Delivered: 4, Assigned: 3, Paid: 2, Pending: 1 };

// Orders placed together (same phone + location + minute) become one group, newest first
export function groupOrders(orders, products) {
  const groups = {};

  orders.forEach((order) => {
    const product = products.find((p) => p.id === order.product_id);
    const price = product ? parseFloat(product.price) : 0;
    const qty = parseInt(order.qty) || 1;
    const minute = Math.floor(new Date(order.created_at || order.date || Date.now()).getTime() / 60000);
    const key = `${order.cust_phone}_${order.location}_${minute}`;

    groups[key] ??= {
      id: order.id,
      cust_name: order.cust_name,
      cust_phone: order.cust_phone,
      cust_email: order.cust_email,
      location: order.location,
      status: order.status,
      courier_id: order.courier_id,
      created_at: order.created_at || order.date,
      items: [],
      orderIds: [],
    };
    const group = groups[key];

    group.items.push({
      id: order.id,
      productId: order.product_id,
      productName: product ? product.name : `Product #${order.product_id}`,
      qty,
      price,
      subtotal: price * qty,
    });
    group.orderIds.push(order.id);
    if ((STATUS_PRIORITY[order.status] || 0) > (STATUS_PRIORITY[group.status] || 0)) group.status = order.status;
  });

  return Object.values(groups)
    .map((g) => ({
      ...g,
      totalAmount: g.items.reduce((sum, i) => sum + i.subtotal, 0),
      totalItems: g.items.reduce((sum, i) => sum + i.qty, 0),
    }))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export function getStatusColor(status = "") {
  switch (status.toLowerCase()) {
    case "delivered": return { bg: "#d1fae5", text: "#047857" };
    case "assigned":  return { bg: "#d1d5db", text: "#1f2937" };
    case "paid":      return { bg: "#e5e7eb", text: "#374151" };
    case "pending":   return { bg: "#f3f4f6", text: "#111827" };
    case "shipped":   return { bg: "#e5e7eb", text: "#374151" };
    default:          return { bg: "#f3f4f6", text: "#4b5563" };
  }
}
