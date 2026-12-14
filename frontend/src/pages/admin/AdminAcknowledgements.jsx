import { useEffect, useState } from "react";
import { getAllAcknowledgements, openPrintableAcknowledgement, ACK_META } from "../../api/acknowledgements";
import { useToast } from "../../context/ToastContext";
import Loader, { EmptyState } from "../../components/Loader";

const TABS = ["All", "Payment", "Purchase", "Sale"];

// Audit trail across every acknowledgement in the system, regardless of who
// it was issued to — useful for reconciling disputes and refund requests.
export default function AdminAcknowledgements() {
  const [tab, setTab] = useState("All");
  const [acks, setAcks] = useState([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    setLoading(true);
    (async () => {
      try {
        const res = await getAllAcknowledgements(tab === "All" ? undefined : tab);
        setAcks(res.data || []);
      } catch (err) {
        toast.error(err.message || "Could not load acknowledgements");
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleOpen = (ack) => {
    try {
      openPrintableAcknowledgement(ack);
    } catch (err) {
      toast.error(err.message || "Could not open the acknowledgement");
    }
  };

  return (
    <div className="dashboard-panel">
      <h1>Acknowledgements (Audit)</h1>
      <p className="muted">Every payment, purchase and sale receipt issued across the marketplace.</p>

      <div className="ack-tabs">
        {TABS.map((t) => (
          <button key={t} className={`ack-tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
            {t === "All" ? "All" : ACK_META[t]?.label || t}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader label="Loading..." />
      ) : acks.length === 0 ? (
        <EmptyState icon="fa-file-shield" title="No acknowledgements" message="Nothing has been issued for this filter yet." />
      ) : (
        <div className="table-wrap mt-30">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ack #</th>
                <th>Type</th>
                <th>Issued to</th>
                <th>Order</th>
                <th>Date</th>
                <th>Amount</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {acks.map((a) => (
                <tr key={a._id}>
                  <td>{a.ackNumber}</td>
                  <td>{ACK_META[a.type]?.label || a.type}</td>
                  <td>{a.issuedToName}</td>
                  <td>{a.order?.orderNumber || String(a.order).slice(-6).toUpperCase()}</td>
                  <td>{new Date(a.issuedAt).toLocaleDateString()}</td>
                  <td>₹{Math.abs(Number(a.amounts?.totalAmount || 0)).toFixed(2)}</td>
                  <td>
                    <button className="btn btn-small" onClick={() => handleOpen(a)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
