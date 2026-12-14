import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { createOrder } from "../api/orders";
import { PAYMENT_METHODS } from "../api/payments";
import { productImageUrl, packLabel } from "../api/products";

const FREE_SHIPPING_OVER = 500;

export default function Checkout() {
  const { sellableItems, itemsTotal, hasUnavailable, clear } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  const [address, setAddress] = useState({
    phone: user?.phone || "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",
  });
  const [paymentMethod, setPaymentMethod] = useState("UPI");

  const shipping = itemsTotal === 0 || itemsTotal >= FREE_SHIPPING_OVER ? 0 : 40;
  const grandTotal = itemsTotal + shipping;

  const handleChange = (e) => setAddress((a) => ({ ...a, [e.target.name]: e.target.value }));

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");
    if (sellableItems.length === 0) {
      setError("Your basket is empty.");
      return;
    }
    if (!/^\d{6}$/.test(address.pincode)) {
      setError("Please enter a valid 6-digit pincode.");
      return;
    }

    setPlacing(true);
    try {
      const res = await createOrder({
        items: sellableItems.map((i) => ({ productId: i.product._id, quantity: i.quantity })),
        shippingAddress: address,
        paymentMethod,
      });

      await clear();

      // An online order is created unpaid and parked at "Awaiting Payment", so
      // the next stop is the payment screen rather than the orders list.
      if (res.requiresPayment) {
        navigate(`/payment/${res.data._id}`, { state: { order: res.data, method: paymentMethod } });
      } else {
        toast.success("Order placed. Pay cash when it arrives.");
        navigate("/dashboard/orders", { state: { newOrderId: res.data._id } });
      }
    } catch (err) {
      setError(err.message || "Could not place the order. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  if (sellableItems.length === 0) {
    return (
      <section className="page-wrap text-center">
        <h2>Your basket is empty</h2>
        <p className="muted">Add some groceries before checking out.</p>
      </section>
    );
  }

  return (
    <section className="checkout-section">
      <h1>Checkout</h1>
      <form className="checkout-container" onSubmit={handlePlaceOrder}>
        <div className="checkout-form">
          <h2>Delivery address</h2>
          {error && <div className="form-error">{error}</div>}
          {hasUnavailable && (
            <div className="form-error">
              Unavailable items were left out of this order. Check your basket if that wasn't intended.
            </div>
          )}

          <div className="input-group">
            <label>Phone number</label>
            <input name="phone" value={address.phone} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label>Flat / House no. and building</label>
            <input name="line1" value={address.line1} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label>Area, street, landmark (optional)</label>
            <input name="line2" value={address.line2} onChange={handleChange} />
          </div>
          <div className="input-row">
            <div className="input-group">
              <label>City</label>
              <input name="city" value={address.city} onChange={handleChange} required />
            </div>
            <div className="input-group">
              <label>State</label>
              <input name="state" value={address.state} onChange={handleChange} required />
            </div>
            <div className="input-group">
              <label>Pincode</label>
              <input name="pincode" value={address.pincode} onChange={handleChange} required />
            </div>
          </div>

          <h2>Payment method</h2>
          <div className="payment-method-grid">
            {PAYMENT_METHODS.map((m) => (
              <label key={m.id} className={`payment-option ${paymentMethod === m.id ? "payment-option-active" : ""}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m.id}
                  checked={paymentMethod === m.id}
                  onChange={() => setPaymentMethod(m.id)}
                />
                <i className={`fas ${m.icon}`} />
                <span className="payment-option-label">{m.label}</span>
                <span className="payment-option-blurb">{m.blurb}</span>
              </label>
            ))}
          </div>

          <button type="submit" className="place-order-btn" disabled={placing}>
            {placing
              ? "Placing order…"
              : paymentMethod === "COD"
              ? `Place order — ₹${grandTotal.toFixed(2)} on delivery`
              : `Continue to pay ₹${grandTotal.toFixed(2)}`}
          </button>
          <p className="helper-text" style={{ textAlign: "center", marginTop: 10 }}>
            <i className="fas fa-lock" /> You'll get an acknowledgement receipt the moment payment is confirmed.
          </p>
        </div>

        <div className="order-summary">
          <h2>Order summary</h2>
          {sellableItems.map((item) => (
            <p key={item.product._id} className="summary-item">
              <img src={productImageUrl(item.product)} alt={item.product.title} />
              <span style={{ flex: 1 }}>
                {item.product.title}
                <span className="muted"> · {packLabel(item.product)} × {item.quantity}</span>
              </span>
              <span>₹{(item.product.price * item.quantity).toFixed(2)}</span>
            </p>
          ))}
          <hr />
          <p>Items total: ₹{itemsTotal.toFixed(2)}</p>
          <p>Shipping: {shipping === 0 ? "Free" : `₹${shipping}`}</p>
          <hr />
          <h3>Total: ₹{grandTotal.toFixed(2)}</h3>
        </div>
      </form>
    </section>
  );
}
