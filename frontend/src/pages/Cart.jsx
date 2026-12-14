import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import Loader, { EmptyState } from "../components/Loader";
import { productImageUrl, packLabel, expiryLabel } from "../api/products";

const FREE_SHIPPING_OVER = 500;

export default function Cart() {
  const { items, itemsTotal, hasUnavailable, loading, setQuantity, remove, clear } = useCart();
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();

  const changeQty = async (productId, quantity) => {
    setBusyId(productId);
    try {
      await setQuantity(productId, quantity);
    } catch (err) {
      toast.error(err.message || "Could not update quantity");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (productId) => {
    try {
      await remove(productId);
      toast.info("Removed from basket");
    } catch (err) {
      toast.error(err.message || "Could not remove item");
    }
  };

  const handleClear = async () => {
    try {
      await clear();
      toast.info("Basket cleared");
    } catch (err) {
      toast.error(err.message || "Could not clear basket");
    }
  };

  if (loading) return <Loader label="Loading your basket…" />;

  if (items.length === 0) {
    return (
      <section className="page-wrap">
        <EmptyState
          icon="fa-basket-shopping"
          title="Your basket is empty"
          message="Browse fresh produce, daily staples and household essentials."
          action={
            <Link to="/products" className="btn btn-primary" style={{ marginTop: 16, display: "inline-block" }}>
              Start shopping
            </Link>
          }
        />
      </section>
    );
  }

  const shipping = itemsTotal === 0 || itemsTotal >= FREE_SHIPPING_OVER ? 0 : 40;
  const grandTotal = itemsTotal + shipping;
  const awayFromFree = FREE_SHIPPING_OVER - itemsTotal;

  return (
    <section className="cart-section">
      <h1>Your Basket</h1>

      {hasUnavailable && (
        <div className="form-error" style={{ marginBottom: 16 }}>
          Some items are no longer available in the quantity you added and have been left out of the total.
        </div>
      )}

      <div className="cart-container">
        <div className="cart-items">
          {items.map((item) => {
            const product = item.product;
            if (!product) {
              return (
                <div className="cart-item cart-item-stale" key={Math.random()}>
                  <div className="cart-info">
                    <h3>Item no longer listed</h3>
                  </div>
                </div>
              );
            }
            const unavailable = product.status !== "available" || product.stock < item.quantity;
            const expiry = expiryLabel(product);
            const busy = busyId === product._id;

            return (
              <div className={`cart-item ${unavailable ? "cart-item-stale" : ""}`} key={product._id}>
                <img src={productImageUrl(product)} alt={product.title} />
                <div className="cart-info">
                  <h3>
                    <Link to={`/products/${product._id}`}>{product.title}</Link>
                  </h3>
                  <p className="muted">
                    {product.brand} · {packLabel(product)}
                  </p>
                  {expiry && <p className={`expiry-note expiry-${expiry.tone}`}>{expiry.text}</p>}
                  {unavailable && (
                    <p className="stale-reason">
                      {product.status !== "available" ? "No longer available" : `Only ${product.stock} left in stock`}
                    </p>
                  )}

                  <div className="qty-stepper">
                    <button
                      onClick={() => changeQty(product._id, item.quantity - 1)}
                      disabled={busy || item.quantity <= 1}
                      aria-label="Decrease quantity"
                    >
                      <i className="fas fa-minus" />
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      onClick={() => changeQty(product._id, item.quantity + 1)}
                      disabled={busy || item.quantity >= product.stock}
                      aria-label="Increase quantity"
                    >
                      <i className="fas fa-plus" />
                    </button>
                    <span className="line-total">₹{(product.price * item.quantity).toFixed(2)}</span>
                  </div>
                </div>
                <button className="remove-btn" onClick={() => handleRemove(product._id)}>
                  <i className="fas fa-trash" /> Remove
                </button>
              </div>
            );
          })}
          <button className="btn" onClick={handleClear} style={{ alignSelf: "flex-start" }}>
            Clear basket
          </button>
        </div>

        <div className="cart-summary">
          <h2>Bill Summary</h2>
          <p>
            Items total: <strong>₹{itemsTotal.toFixed(2)}</strong>
          </p>
          <p>Shipping: {shipping === 0 ? "Free" : `₹${shipping}`}</p>

          {shipping > 0 && awayFromFree > 0 && (
            <p className="free-delivery-nudge">Add ₹{awayFromFree.toFixed(2)} more for free shipping.</p>
          )}

          <h3>To pay: ₹{grandTotal.toFixed(2)}</h3>
          <button className="checkout-btn" onClick={() => navigate("/checkout")} disabled={itemsTotal === 0}>
            Proceed to checkout
          </button>
          <Link to="/products" className="btn btn-full" style={{ marginTop: 12, textAlign: "center", display: "block" }}>
            Continue shopping
          </Link>
        </div>
      </div>
    </section>
  );
}
