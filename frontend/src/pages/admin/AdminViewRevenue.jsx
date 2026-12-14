import { useEffect, useMemo, useState } from "react";
import { getAdminStats } from "../../api/admin";
import { getAllOrders } from "../../api/orders";
import { getAllPayments } from "../../api/payments";
import Loader from "../../components/Loader";

export default function AdminViewRevenue() {
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [statsRes, ordersRes, paymentsRes] = await Promise.all([
          getAdminStats(), getAllOrders(), getAllPayments("Paid"),
        ]);
        if (!cancelled) {
          setStats(statsRes.data);
          setOrders(ordersRes.data || []);
          setPayments(paymentsRes.data || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const paymentMix = useMemo(() => {
    const map = {};
    payments.forEach((p) => {
      const key = p.method;
      if (!map[key]) map[key] = { total: 0, count: 0 };
      map[key].total += p.amount;
      map[key].count += 1;
    });
    return Object.entries(map).map(([method, v]) => ({ method, ...v }));
  }, [payments]);

  const codPendingCount = orders.filter(
    (o) => o.paymentMethod === "COD" && !o.isPaid && !["Cancelled", "Rejected"].includes(o.orderStatus)
  ).length;

  const monthly = useMemo(() => {
    const map = {};
    orders.forEach((o) => {
      const d = new Date(o.createdAt);
      const key = `${d.toLocaleString("default", { month: "short" })} ${d.getFullYear()}`;
      map[key] = (map[key] || 0) + (o.totalAmount || 0);
    });
    return Object.entries(map).slice(-6);
  }, [orders]);

  const maxVal = Math.max(1, ...monthly.map(([, v]) => v));

  if (loading) return <Loader label="Crunching the numbers..." />;

  return (
    <div className="dashboard-panel">
      <h1>Revenue & Analytics</h1>

      <div className="quick-stats-grid">
        <div className="quick-stat">
          <strong>₹{stats?.totalRevenue ?? 0}</strong>
          <span>Total Revenue (Paid Orders)</span>
        </div>
        <div className="quick-stat">
          <strong>{stats?.orderCount ?? 0}</strong>
          <span>Total Orders</span>
        </div>
        <div className="quick-stat">
          <strong>₹{orders.length ? Math.round(orders.reduce((s, o) => s + o.totalAmount, 0) / orders.length) : 0}</strong>
          <span>Avg. Order Value</span>
        </div>
        <div className="quick-stat">
          <strong>{stats?.productCount ?? 0}</strong>
          <span>Products Available</span>
        </div>
      </div>

      <h2>Payment Mix</h2>
      {paymentMix.length === 0 ? (
        <p className="muted">No payments recorded yet.</p>
      ) : (
        <div className="payment-mix-grid">
          {paymentMix.map((m) => (
            <div className="payment-mix-card" key={m.method}>
              <span className="muted">{m.method}</span>
              <strong>₹{Number(m.total).toFixed(2)}</strong>
              <span className="muted">{m.count} payment{m.count === 1 ? "" : "s"}</span>
            </div>
          ))}
          <div className="payment-mix-card payment-mix-card-cod">
            <span className="muted">COD pending collection</span>
            <strong>{codPendingCount} orders</strong>
          </div>
        </div>
      )}

      <h2>Revenue by Month</h2>
      {monthly.length === 0 ? (
        <p className="muted">No order data yet.</p>
      ) : (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 20, height: 220, padding: "20px 0" }}>
          {monthly.map(([label, val]) => (
            <div key={label} style={{ textAlign: "center", flex: 1 }}>
              <div
                style={{
                  height: `${Math.max(6, (val / maxVal) * 160)}px`,
                  background: "linear-gradient(180deg, #4ade80, #22c55e)",
                  borderRadius: "6px 6px 0 0",
                  marginBottom: 8,
                }}
                title={`₹${val}`}
              />
              <div className="muted" style={{ fontSize: "0.75rem" }}>
                {label}
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--accent)", fontWeight: 600 }}>₹{val}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
