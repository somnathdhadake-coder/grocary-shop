import { api } from "./client";

// GET /api/cart
export const getCart = () => api.get("/cart");

// POST /api/cart { productId, quantity } — adds to any existing quantity.
export const addToCart = (productId, quantity = 1) => api.post("/cart", { productId, quantity });

// DELETE /api/cart/:productId
export const removeFromCart = (productId) => api.del(`/cart/${productId}`);

// DELETE /api/cart
export const clearCart = () => api.del("/cart");
