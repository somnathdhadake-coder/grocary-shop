import { Link, useLocation } from "react-router-dom";
import { openPrintableAcknowledgement } from "../api/acknowledgements";
import { useToast } from "../context/ToastContext";

// Landed on right after a successful payment — shows the receipt inline so
// the shopper has confirmation before navigating anywhere else.
export default function PaymentAcknowledgement() {
  const location = useLocation();
  const toast = useToast();
  const result = location.state?.result;

  if (!result) {
    return (
      <section className="page-wrap text-center">
        <h2>No payment details to show</h2>
        <p className="muted">
          If you just paid, check <Link to="/dashboard/orders">My Orders</Link> — your receipt is saved there.
        </p>
      </section>
    );
  }

  const { payment, order, acknowledgement } = result;

  const handlePrint = () => {
    try {
      openPrintableAcknowledgement(acknowledgement);
    } catch (err) {
      toast.error(err.message || "Could not open the receipt");
    }
  };

  return (
    <section className="page-wrap ack-success">
      <div className="ack-success-card">
        <i className="fas fa-circle-check ack-success-icon" />
        <h1>Payment received</h1>
        <p className="muted">Order #{order?._id?.slice(-6).toUpperCase()}</p>

        <div className="ack-success-amount">₹{Number(payment.amount).toFixed(2)}</div>
        <p className="muted">{payment.method}</p>

        <dl className="ack-success-meta">
          <div>
            <dt>Acknowledgement</dt>
            <dd>{acknowledgement?.ackNumber}</dd>
          </div>
          <div>
            <dt>Receipt number</dt>
            <dd>{payment.receiptNumber}</dd>
          </div>
          <div>
            <dt>Gateway transaction</dt>
            <dd className="mono-small">{payment.gatewayPaymentId}</dd>
          </div>
        </dl>

        <div className="ack-success-actions">
          <button className="btn btn-primary" onClick={handlePrint}>
            <i className="fas fa-print" /> View / print receipt
          </button>
          <Link to="/dashboard/orders" className="btn">
            Go to my orders
          </Link>
        </div>

        <p className="helper-text" style={{ marginTop: 18 }}>
          You'll receive a purchase acknowledgement once your order is delivered.
        </p>
      </div>
    </section>
  );
}
