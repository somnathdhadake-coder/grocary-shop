import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyListings, deleteProduct } from "../../api/products";
import { useToast } from "../../context/ToastContext";
import Loader, { EmptyState } from "../../components/Loader";
import { productImageUrl, packLabel, expiryLabel } from "../../api/products";

export default function SellerListings() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const toast = useToast();

  const load = async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await getMyListings();
      setProducts(res.data || []);
    } catch (err) {
      if (!silent) toast.error(err.message || "Could not load your listings");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    // Stock/status changes whenever a buyer purchases one of your products, so
    // keep this screen fresh automatically instead of requiring a manual reload.
    const interval = setInterval(() => load({ silent: true }), 15000);
    const onFocus = () => load({ silent: true });
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDelete = async (id) => {
    if (!confirm("Remove this listing? This cannot be undone.")) return;
    try {
      await deleteProduct(id);
      setProducts((b) => b.filter((x) => x._id !== id));
      toast.success("Listing removed");
    } catch (err) {
      toast.error(err.message || "Could not remove listing");
    }
  };

  if (loading) return <Loader label="Loading your listings..." />;

  return (
    <div className="dashboard-panel">
      <div className="flex-between">
        <h1 className="mb-0">My Listings</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-small" onClick={() => load({ silent: true })} disabled={refreshing} title="Refresh">
            <i className={`fas fa-rotate ${refreshing ? "fa-spin" : ""}`} /> Refresh
          </button>
          <Link to="/sell-product" className="btn btn-primary">
            <i className="fas fa-plus" /> Add New Product
          </Link>
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState icon="fa-basket-shopping" title="No listings yet" message="Start selling fresh groceries on FreshCart today." />
      ) : (
        <div className="table-wrap mt-30">
          <table className="data-table">
            <thead>
              <tr>
                <th></th>
                <th>Name</th>
                <th>Pack</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Expiry</th>
                <th>Status</th>
                <th>Views</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const expiry = expiryLabel(p);
                return (
                  <tr key={p._id}>
                    <td>
                      <img src={productImageUrl(p)} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 4 }} />
                    </td>
                    <td>
                      <Link to={`/products/${p._id}`}>{p.title}</Link>
                      <div className="muted" style={{ fontSize: "0.75rem" }}>{p.brand}</div>
                    </td>
                    <td>{packLabel(p)}</td>
                    <td>₹{p.price}</td>
                    <td className={p.stock <= (p.lowStockThreshold || 5) ? "text-warn" : ""}>{p.stock}</td>
                    <td className={expiry ? `expiry-note expiry-${expiry.tone}` : ""}>{expiry ? expiry.text : "—"}</td>
                    <td>
                      <span className={`status status-${p.status === "available" ? "delivered" : "pending"}`}>
                        {p.status}
                      </span>
                    </td>
                    <td>{p.views}</td>
                    <td>
                      <button className="btn btn-danger btn-small" onClick={() => handleDelete(p._id)}>
                        <i className="fas fa-trash" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
