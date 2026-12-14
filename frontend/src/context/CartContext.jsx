import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as cartApi from "../api/cart";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState({ items: [] });
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setCart({ items: [] });
      return;
    }
    setLoading(true);
    try {
      const res = await cartApi.getCart();
      setCart(res.data || { items: [] });
    } catch {
      setCart({ items: [] });
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // The write endpoints return the cart WITHOUT populated product data, so
  // reload afterwards to keep titles, prices and pack sizes intact.
  const reload = useCallback(async () => {
    const res = await cartApi.getCart();
    setCart(res.data);
    return res.data;
  }, []);

  const add = useCallback(async (productId, quantity = 1) => {
    await cartApi.addToCart(productId, quantity);
    return reload();
  }, [reload]);

  // There's no "set exact quantity" endpoint — addToCart only increments — so
  // a decrease is expressed as remove-then-re-add at the new quantity, and an
  // increase just adds the difference.
  const setQuantity = useCallback(async (productId, quantity) => {
    if (quantity <= 0) {
      await cartApi.removeFromCart(productId);
      return reload();
    }
    const current = cart.items.find((i) => (i.product?._id || i.product) === productId);
    const currentQty = current?.quantity || 0;
    if (quantity > currentQty) {
      await cartApi.addToCart(productId, quantity - currentQty);
    } else if (quantity < currentQty) {
      await cartApi.removeFromCart(productId);
      await cartApi.addToCart(productId, quantity);
    }
    return reload();
  }, [cart.items, reload]);

  const remove = useCallback(async (productId) => {
    await cartApi.removeFromCart(productId);
    return reload();
  }, [reload]);

  const clear = useCallback(async () => {
    await cartApi.clearCart();
    setCart({ items: [] });
  }, []);

  const items = cart.items || [];
  const itemCount = items.reduce((sum, i) => sum + (i.quantity || 0), 0);

  // A cart line can go stale between visits (sold out, listing removed) —
  // the populated product comes back null or its stock may now be short.
  const sellableItems = items.filter((i) => i.product && i.product.stock >= i.quantity && i.product.status === "available");
  const itemsTotal = sellableItems.reduce((sum, i) => sum + (i.product?.price || 0) * (i.quantity || 0), 0);
  const hasUnavailable = sellableItems.length !== items.length;

  const value = {
    cart, items, sellableItems, itemCount, itemsTotal, hasUnavailable,
    loading, refresh, add, setQuantity, remove, clear,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
