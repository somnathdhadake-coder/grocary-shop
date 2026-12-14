import { useEffect, useState } from "react";
import { getMyAcknowledgements, openPrintableAcknowledgement, ACK_META } from "../../api/acknowledgements";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Loader, { EmptyState } from "../../components/Loader";

// One page, used from both /dashboard/acknowledgements (buyer) and
// /seller/acknowledgements. A buyer only ever has Payment and Purchase
// documents; a seller only ever has Sale documents — the backend enforces
// that by issuing them that way, so the tab list just reflects what comes back.
export default function Acknowledgements() {
  const { isSeller } = useAuth();
  const toast = useToast();
  const [acks, setAcks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await getMyAcknowledgements(filter || undefined);
        if (!cancelled) setAcks(res.data || []);
      } catch (err) {
        if (!cancelled) toast.error(err.message || "Could not load acknowledgements");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const handlePrint = (ack) => {
    try {
      openPrintableAcknowledgement(ack);
    } catch (err) {
      toast.error(err.message || "Could not open the receipt");
    }
  };

  const tabs = isSeller ? ["", "Sale"] : ["", "Payment", "Purchase"];

  return (
    <div className="dashboard-panel">
      <h1>Acknowledgements</h1>
      <p className="muted">
        {isSeller
          ? "Confirmations of groceries you've sold, issued once each order is delivered."
          : "Receipts for payments made and groceries purchased."}
      </p>

      <div className="ack-tabs">
        {tabs.map((t) => (
          <button key={t || "all"} className={filter === t ? "active" : ""} onClick={() => setFilter(t)}>
            {t ? ACK_META[t]?.label : "All"}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader label="Loading acknowledgements…" />
      ) : acks.length === 0 ? (
        <EmptyState
          icon="fa-receipt"
          title="No acknowledgements yet"
          message={
            isSeller
              ? "Sale acknowledgements appear here once a confirmed order is delivered."
              : "Payment and purchase receipts appear here as you shop."
          }
        />
      ) : (
        <div className="ack-list">
          {acks.map((ack) => {
            const meta = ACK_META[ack.type] || {};
            const amount = ack.amounts?.totalAmount;
            return (
              <div className="ack-row" key={ack._id}>
                <div className={`ack-row-icon ack-row-icon-${ack.type.toLowerCase()}`}>
                  <i className={`fas ${meta.icon || "fa-file-invoice"}`} />
                </div>
                <div className="ack-row-body">
                  <div className="ack-row-top">
                    <strong>{ack.ackNumber}</strong>
                    <span className="ack-row-type">{meta.label}</span>
                  </div>
                  <p className="muted">
                    Order #{(typeof ack.order === "string" ? ack.order : ack.order?._id || "").slice(-6).toUpperCase()} ·{" "}
                    {new Date(ack.issuedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </p>
                </div>
                <div className="ack-row-amount">
                  {ack.type === "Sale" ? "You receive" : ack.type === "Payment" ? "Paid" : "Total"}
                  <strong>₹{Number(amount || 0).toFixed(2)}</strong>
                </div>
                <button className="btn btn-small" onClick={() => handlePrint(ack)}>
                  <i className="fas fa-print" /> View
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
