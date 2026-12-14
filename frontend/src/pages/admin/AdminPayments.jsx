import { useEffect, useState } from "react";
import { getAllPayments } from "../../api/payments";
import { useToast } from "../../context/ToastContext";
import Loader, { EmptyState } from "../../components/Loader";

const STATUS_FILTERS = ["", "Paid", "Failed", "Refunded", "Created", "Pending"];

const STATUS_TONE = {
  Paid: "status-delivered",
  Failed: "status-rejected",
  Refunded: "status-cancelled",
  Created: "status-pending-confirmation",
  Pending: "status-processing",
};

// Reconciliation view: every payment attempt against the gateway, regardless
// of outcome, so a support agent can trace what happened to a specific order.
export default function AdminPayments() {
  const [payments, setPayments] = useState([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    setLoading(true);
    (async () => {
      try {
        const res = await getAllPayments(status || undefined);
        setPayments(res.data || []);
      } catch (err) {
        toast.error(err.message || "Could not load payments");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const totalCollected = payments
    .filter((p) => p.status === "Paid")
    .reduce((sum, p) => sum + p.amount, 0);

  if (loading && payments.length === 0) return <Loader label="Loading payments..." />;

  return (
    <div className="dashboard-panel">
      <h1>Payments</h1>
      <p className="muted">
        Every payment attempt made through the FreshPay gateway. Collected so far: ₹{totalCollected.toFixed(2)}
      </p>

      <div className="ack-tabs">
        {STATUS_FILTERS.map((s) => (
          <button key={s || "all"} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>
            {s || "All"}
          </button>
        ))}
      </div>

      {payments.length === 0 ? (
        <EmptyState icon="fa-credit-card" title="No payments" message="No payments match this filter." />
      ) : (
        <div className="table-wrap mt-30">
          <table className="data-table">
            <thead>
              <tr>
                <th>Buyer</th>
                <th>Order</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Receipt #</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id}>
                  <td>{p.buyer?.name}</td>
                  <td>{p.order?.orderNumber || String(p.order).slice(-6).toUpperCase()}</td>
                  <td>{p.method}</td>
                  <td>₹{Number(p.amount).toFixed(2)}</td>
                  <td>
                    <span className={`status ${STATUS_TONE[p.status] || ""}`}>{p.status}</span>
                  </td>
                  <td className="muted small">{p.receiptNumber || "—"}</td>
                  <td>{new Date(p.createdAt).toLocaleString("en-IN")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
