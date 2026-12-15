import { Fragment, useEffect, useState } from "react";
import { getAllOrders, adminApproveOrder } from "../../api/orders";
import { statusSlug } from "../../utils/orderStatus";
import { useToast } from "../../context/ToastContext";
import Loader from "../../components/Loader";

const FILTERS = [
  "All",
  "Awaiting Payment",
  "Pending Confirmation",
  "Seller Confirmed",
  "Admin Approved",
  "Processing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
  "Rejected",
  "Returned",
];

export default function AdminViewOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [expanded, setExpanded] = useState(null);
  const [busy, setBusy] = useState(null);
  const toast = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await getAllOrders(filter === "All" ? undefined : filter);
      setOrders(res.data || []);
    } catch (err) {
      toast.error(err.message || "Could not load orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const handleApproval = async (id, action) => {
    const note = window.prompt(`Optional note for this ${action}:`) || undefined;
    setBusy(id);
    try {
      const res = await adminApproveOrder(id, action, note);
      setOrders((os) => os.map((o) => (o._id === id ? { ...o, ...res.data } : o)));
      toast.success(`Order ${action === "approve" ? "approved" : "rejected"}`);
    } catch (err) {
      toast.error(err.message || "Could not update order");
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <Loader label="Loading orders..." />;

  return (
    <div className="dashboard-panel">
      <div className="flex-between">
        <h1 className="mb-0">All Orders</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          {FILTERS.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>
      <p className="muted">{orders.length} orders</p>

      <div className="table-wrap mt-30">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Buyer</th>
              <th>Date</th>
              <th>Items</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Seller Status</th>
              <th>Order Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <Fragment key={o._id}>
                <tr>
                  <td>#{o._id.slice(-6).toUpperCase()}</td>
                  <td>
                    {o.buyer?.name}
                    <br />
                    <span className="muted" style={{ fontSize: "0.78rem" }}>{o.buyer?.email}</span>
                  </td>
                  <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td>{o.items.length}</td>
                  <td>₹{o.totalAmount}</td>
                  <td>
                    {o.paymentMethod}
                    {o.paymentStatus && <div className="muted" style={{ fontSize: "0.75rem" }}>{o.paymentStatus}</div>}
                  </td>
                  <td>
                    <span className={`status status-${statusSlug(o.sellerConfirmation?.status || "pending")}`}>
                      {o.sellerConfirmation?.status}
                    </span>
                  </td>
                  <td>
                    <span className={`status status-${statusSlug(o.orderStatus)}`}>{o.orderStatus}</span>
                    {o.orderStatus === "Delivered" && (
                      <div className="muted" style={{ fontSize: 12 }}>
                        {o.buyerConfirmation?.confirmed ? "Buyer confirmed ✔" : "Buyer not confirmed yet"}
                      </div>
                    )}
                  </td>
                  <td className="inline-actions">
                    <button className="btn btn-small" onClick={() => setExpanded(expanded === o._id ? null : o._id)}>
                      {expanded === o._id ? "Hide" : "Details"}
                    </button>
                    {o.orderStatus === "Seller Confirmed" && (
                      <>
                        <button
                          className="btn btn-small btn-primary"
                          disabled={busy === o._id}
                          onClick={() => handleApproval(o._id, "approve")}
                        >
                          Approve
                        </button>
                        <button
                          className="btn btn-small btn-danger"
                          disabled={busy === o._id}
                          onClick={() => handleApproval(o._id, "reject")}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
                {expanded === o._id && (
                  <tr>
                    <td colSpan={9} className="order-detail-cell">
                      <div style={{ padding: "10px 0" }}>
                        <strong>Items</strong>
                        <ul style={{ margin: "8px 0", paddingLeft: 20 }}>
                          {o.items.map((it, i) => (
                            <li key={i}>
                              {it.title} ({it.packLabel}) × {it.quantity} — ₹{it.price * it.quantity}{" "}
                              <span className={`status status-${statusSlug(it.sellerStatus)}`} style={{ marginLeft: 6 }}>
                                {it.sellerStatus}
                              </span>
                              {it.sellerNote && <span className="muted"> — "{it.sellerNote}"</span>}
                            </li>
                          ))}
                        </ul>

                        {o.trackingNumber && (
                          <p className="muted">
                            <strong>Tracking #:</strong> {o.trackingNumber}
                            {o.courier && <> via {o.courier}</>}
                          </p>
                        )}

                        {o.statusHistory?.length > 0 && (
                          <>
                            <strong>Timeline</strong>
                            <ul className="tracking-timeline">
                              {o.statusHistory.map((h, i) => (
                                <li key={i}>
                                  <div className="tt-status">{h.status}</div>
                                  <div className="tt-meta">
                                    {new Date(h.changedAt).toLocaleString()}
                                    {h.location && ` — ${h.location}`}
                                    {h.note && ` — ${h.note}`}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
