import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getUserDetail } from "../../api/admin";
import { deleteProduct, productImageUrl } from "../../api/products";
import { statusSlug } from "../../utils/orderStatus";
import { useToast } from "../../context/ToastContext";
import Loader from "../../components/Loader";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

function OrdersTable({ orders, showBuyer }) {
  if (!orders.length) return <p className="muted">No orders.</p>;
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Order</th>
            {showBuyer && <th>Buyer</th>}
            <th>Items</th>
            <th>Total</th>
            <th>Status</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o._id}>
              <td>#{String(o._id).slice(-6).toUpperCase()}</td>
              {showBuyer && <td>{o.buyer?.name || "—"}</td>}
              <td>{o.items?.map((i) => `${i.title} ×${i.quantity}`).join(", ")}</td>
              <td>{money(o.totalAmount)}</td>
              <td>
                <span className={`status status-${statusSlug(o.orderStatus)}`}>{o.orderStatus}</span>
              </td>
              <td>{new Date(o.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminUserDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await getUserDetail(id);
      setData(res.data);
    } catch (err) {
      toast.error(err.message || "Could not load user");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const removeProduct = async (p) => {
    if (!window.confirm(`Remove listing "${p.title}"?`)) return;
    try {
      await deleteProduct(p._id);
      toast.success("Listing removed");
      load();
    } catch (err) {
      toast.error(err.message || "Could not remove listing");
    }
  };

  if (loading) return <Loader label="Loading user..." />;
  if (!data) return <div className="dashboard-panel"><p>User not found.</p><Link to="/admin/users">Back to users</Link></div>;

  const { user, buyerOrders, products, sellerOrders, summary } = data;
  const isSeller = user.role === "seller";

  return (
    <div className="dashboard-panel">
      <Link to="/admin/users">&larr; Back to users</Link>
      <h1 style={{ marginTop: 10 }}>
        {user.name} <span className="role-badge">{user.role}</span>
      </h1>
      <p className="muted">
        {user.email}
        {user.phone ? ` · ${user.phone}` : ""} · Joined {new Date(user.createdAt).toLocaleDateString()} ·{" "}
        <span className={`status ${user.isBlocked ? "status-cancelled" : "status-delivered"}`}>
          {user.isBlocked ? "Blocked" : "Active"}
        </span>
      </p>

      <div className="table-wrap mt-30">
        <table className="data-table">
          <tbody>
            <tr><th>Orders placed (as buyer)</th><td>{summary.ordersPlaced}</td></tr>
            <tr><th>Amount spent (paid)</th><td>{money(summary.amountSpent)}</td></tr>
            {isSeller && (
              <>
                <tr><th>Shop</th><td>{user.sellerProfile?.shopName || "—"} {user.sellerProfile?.verifiedSeller ? "✔ Verified" : ""}</td></tr>
                <tr><th>Listings (active / total)</th><td>{summary.activeListings} / {summary.listings}</td></tr>
                <tr><th>Orders received</th><td>{summary.ordersReceived}</td></tr>
              </>
            )}
          </tbody>
        </table>
      </div>

      {isSeller && (
        <>
          <h2 className="mt-30">Seller listings</h2>
          {products.length === 0 ? (
            <p className="muted">No listings.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th></th><th>Product</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <img src={productImageUrl(p)} alt="" width={40} height={40} style={{ objectFit: "cover", borderRadius: 6 }} />
                      </td>
                      <td><Link to={`/products/${p._id}`}>{p.title}</Link></td>
                      <td>{money(p.price)}</td>
                      <td>{p.stock}</td>
                      <td>{p.status}</td>
                      <td>
                        {p.status !== "removed" && (
                          <button className="btn btn-small btn-danger" onClick={() => removeProduct(p)}>Remove</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 className="mt-30">Orders received by this seller</h2>
          <OrdersTable orders={sellerOrders} showBuyer />
        </>
      )}

      <h2 className="mt-30">Orders placed by this user</h2>
      <OrdersTable orders={buyerOrders} />

      {user.wishlist?.length > 0 && (
        <>
          <h2 className="mt-30">Wishlist</h2>
          <ul>
            {user.wishlist.map((w) => (
              <li key={w._id}><Link to={`/products/${w._id}`}>{w.title}</Link> — {money(w.price)}</li>
            ))}
          </ul>
        </>
      )}

      <p className="muted mt-30">
        To approve or reject orders, go to <Link to="/admin/orders">All Orders</Link>. To edit any listing, go to{" "}
        <Link to="/admin/products">Manage Products</Link>.
      </p>
    </div>
  );
}
