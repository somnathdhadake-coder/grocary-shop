import { api } from "./client";

// POST /api/orders { items:[{productId,quantity}], shippingAddress, paymentMethod }
// Responds with { data: order, requiresPayment } — an online paymentMethod
// parks the order at "Awaiting Payment"; route to the payment screen when true.
export const createOrder = (payload) => api.post("/orders", payload);

// GET /api/orders/my-orders
export const getMyOrders = () => api.get("/orders/my-orders");

// GET /api/orders/seller-orders (seller/admin) — orders containing this seller's items
export const getSellerOrders = () => api.get("/orders/seller-orders");

// GET /api/orders (admin), optional status filter
export const getAllOrders = (status) =>
  api.get(`/orders${status ? `?status=${encodeURIComponent(status)}` : ""}`);

// GET /api/orders/:id
export const getOrderById = (id) => api.get(`/orders/${id}`);

// GET /api/orders/:id/track — status timeline only
export const trackOrder = (id) => api.get(`/orders/${id}/track`);

// GET /api/orders/track/:trackingNumber — public lookup, no auth
export const trackByNumber = (trackingNumber) =>
  api.get(`/orders/track/${encodeURIComponent(trackingNumber)}`);

// PUT /api/orders/:id/seller-action { productId, action: 'confirm'|'reject', note }
export const sellerActionOnItem = (id, productId, action, note) =>
  api.put(`/orders/${id}/seller-action`, { productId, action, note });

// PUT /api/orders/:id/admin-approve { action: 'approve'|'reject', note }
export const adminApproveOrder = (id, action, note) =>
  api.put(`/orders/${id}/admin-approve`, { action, note });

// PUT /api/orders/:id/tracking { status, location, note, courier, estimatedDelivery }
export const updateTracking = (id, payload) => api.put(`/orders/${id}/tracking`, payload);

// POST /api/orders/:id/delivery-otp — (re)send the delivery OTP to the buyer
export const sendDeliveryOtp = (id) => api.post(`/orders/${id}/delivery-otp`, {});

// POST /api/orders/:id/verify-delivery { otp, location } — completes the delivery
export const verifyDeliveryOtp = (id, otp, location) =>
  api.post(`/orders/${id}/verify-delivery`, { otp, location });

// PUT /api/orders/:id/confirm-receipt { note } — buyer confirms the order was received
export const confirmReceipt = (id, note) => api.put(`/orders/${id}/confirm-receipt`, { note });

// PUT /api/orders/:id/cancel { reason }
export const cancelOrder = (id, reason) => api.put(`/orders/${id}/cancel`, { reason });

// Delivery lifecycle after admin approval, in order.
export const DELIVERY_STAGES = ["Processing", "Shipped", "Out for Delivery"];
