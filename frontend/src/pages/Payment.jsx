import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { getOrderById } from "../api/orders";
import {
  initiatePayment, gatewayCallback, verifyPayment, buildInstrument,
  ONLINE_METHODS, PAYMENT_METHODS, BANKS, WALLETS,
} from "../api/payments";
import { useToast } from "../context/ToastContext";
import Loader from "../components/Loader";

const methodOptions = PAYMENT_METHODS.filter((m) => ONLINE_METHODS.includes(m.id));

const formatCardNumber = (v) => v.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim();
const formatExpiry = (v) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : `${d.slice(0, 2)}/${d.slice(2)}`;
};

export default function Payment() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState("UPI");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const [card, setCard] = useState({ cardNumber: "", cardHolder: "", expiry: "", cvv: "" });
  const [upiId, setUpiId] = useState("");
  const [bank, setBank] = useState(BANKS[0]);
  const [wallet, setWallet] = useState(WALLETS[0]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getOrderById(orderId);
        if (cancelled) return;
        if (res.data.isPaid || res.data.paymentStatus === "Paid") {
          toast.info("This order has already been paid for.");
          navigate("/dashboard/orders", { replace: true });
          return;
        }
        setOrder(res.data);
        if (ONLINE_METHODS.includes(res.data.paymentMethod)) setMethod(res.data.paymentMethod);
      } catch (err) {
        if (!cancelled) setError(err.message || "Could not load this order.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const buildForm = () => {
    switch (method) {
      case "Card":
        return { cardNumber: card.cardNumber, cardHolder: card.cardHolder, expiry: card.expiry, cvv: card.cvv };
      case "UPI":
        return { upiId };
      case "NetBanking":
        return { bank };
      case "Wallet":
        return { wallet };
      default:
        return {};
    }
  };

  // Runs the full signed round trip: open the attempt, let the (simulated)
  // gateway sign a result, then hand that signature back for the server to
  // verify before it ever marks the order paid.
  const runPayment = async (outcome) => {
    setError("");
    setProcessing(true);
    try {
      const instrument = buildInstrument(method, buildForm());
      const initRes = await initiatePayment(orderId, method, instrument);
      const { paymentId, gatewayOrderId } = initRes.data;

      const cbRes = await gatewayCallback(paymentId, outcome, outcome === "failure" ? "Simulated decline" : undefined);
      if (!cbRes.success) {
        setError(cbRes.data?.reason || "Payment was declined.");
        setProcessing(false);
        return;
      }

      const { gatewayPaymentId, signature } = cbRes.data;
      const verifyRes = await verifyPayment({ gatewayOrderId, gatewayPaymentId, signature });

      toast.success("Payment successful");
      navigate(`/payment/${orderId}/acknowledgement`, {
        replace: true,
        state: { result: verifyRes.data },
      });
    } catch (err) {
      setError(err.message || "The payment could not be completed.");
    } finally {
      setProcessing(false);
    }
  };

  const handlePay = (e) => {
    e.preventDefault();
    runPayment("success");
  };

  if (loading) return <Loader label="Opening secure payment…" />;

  if (error && !order) {
    return (
      <section className="page-wrap text-center">
        <h2>Payment could not be started</h2>
        <p className="form-error" style={{ display: "inline-block" }}>{error}</p>
        <div style={{ marginTop: 20 }}>
          <Link to="/dashboard/orders" className="btn btn-primary">Go to my orders</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="payment-section">
      <div className="payment-shell">
        <header className="payment-header">
          <div>
            <span className="section-tag">Secure checkout</span>
            <h1>Pay ₹{Number(order?.totalAmount || 0).toFixed(2)}</h1>
            <p className="muted">Order #{order?._id?.slice(-6).toUpperCase()}</p>
          </div>
          <div className="payment-lock">
            <i className="fas fa-lock" />
            <span>Encrypted</span>
          </div>
        </header>

        <div className="payment-body">
          <aside className="payment-methods">
            {methodOptions.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`payment-method-tab ${method === m.id ? "active" : ""}`}
                onClick={() => { setMethod(m.id); setError(""); }}
              >
                <i className={`fas ${m.icon}`} />
                <span>
                  <strong>{m.label}</strong>
                  <small>{m.blurb}</small>
                </span>
              </button>
            ))}
          </aside>

          <form className="payment-form" onSubmit={handlePay}>
            {error && <div className="form-error">{error}</div>}

            {method === "Card" && (
              <>
                <div className="input-group">
                  <label>Card number</label>
                  <input
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="4111 1111 1111 1111"
                    value={card.cardNumber}
                    onChange={(e) => setCard((c) => ({ ...c, cardNumber: formatCardNumber(e.target.value) }))}
                    required
                  />
                </div>
                <div className="input-group">
                  <label>Name on card</label>
                  <input
                    autoComplete="cc-name"
                    value={card.cardHolder}
                    onChange={(e) => setCard((c) => ({ ...c, cardHolder: e.target.value }))}
                    required
                  />
                </div>
                <div className="input-row">
                  <div className="input-group">
                    <label>Expiry (MM/YY)</label>
                    <input
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="12/30"
                      value={card.expiry}
                      onChange={(e) => setCard((c) => ({ ...c, expiry: formatExpiry(e.target.value) }))}
                      required
                    />
                  </div>
                  <div className="input-group">
                    <label>CVV</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      maxLength={4}
                      placeholder="•••"
                      value={card.cvv}
                      onChange={(e) => setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, "") }))}
                      required
                    />
                  </div>
                </div>
              </>
            )}

            {method === "UPI" && (
              <div className="input-group">
                <label>UPI ID</label>
                <input placeholder="yourname@okaxis" value={upiId} onChange={(e) => setUpiId(e.target.value)} required />
              </div>
            )}

            {method === "NetBanking" && (
              <div className="input-group">
                <label>Choose your bank</label>
                <select value={bank} onChange={(e) => setBank(e.target.value)}>
                  {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            )}

            {method === "Wallet" && (
              <div className="input-group">
                <label>Choose your wallet</label>
                <select value={wallet} onChange={(e) => setWallet(e.target.value)}>
                  {WALLETS.map((w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </div>
            )}

            <button type="submit" className="place-order-btn" disabled={processing}>
              {processing ? "Processing payment…" : `Pay ₹${Number(order?.totalAmount || 0).toFixed(2)}`}
            </button>

            <div className="sandbox-note">
              <strong>Test mode.</strong> This is a sandbox payment flow — no real money moves. Use the button below
              to see what a declined payment looks like.
            </div>

            <button
              type="button"
              className="btn btn-full"
              style={{ marginTop: 10 }}
              onClick={() => runPayment("failure")}
              disabled={processing}
            >
              Simulate a declined payment
            </button>

            <button
              type="button"
              className="btn btn-full"
              style={{ marginTop: 10 }}
              onClick={() => navigate("/dashboard/orders")}
              disabled={processing}
            >
              Pay later — go to my orders
            </button>
          </form>
        </div>
      </div>

      {processing && (
        <div className="payment-overlay">
          <div className="spinner" />
          <p>Contacting your bank…</p>
          <small>Please don't close or refresh this page.</small>
        </div>
      )}
    </section>
  );
}
