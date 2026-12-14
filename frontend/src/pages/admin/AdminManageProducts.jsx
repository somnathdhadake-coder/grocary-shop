import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProducts, deleteProduct, productImageUrl } from "../../api/products";
import { useToast } from "../../context/ToastContext";
import Loader, { EmptyState } from "../../components/Loader";

export default function AdminManageProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const toast = useToast();

  const load = async (kw = "") => {
    setLoading(true);
    try {
      const res = await getProducts({ keyword: kw || undefined, limit: 100 });
      setProducts(res.data || []);
    } catch (err) {
      toast.error(err.message || "Could not load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    load(keyword);
  };

  const handleDelete = async (id) => {
    if (!confirm("Remove this product listing?")) return;
    try {
      await deleteProduct(id);
      setProducts((b) => b.filter((x) => x._id !== id));
      toast.success("Product removed");
    } catch (err) {
      toast.error(err.message || "Could not remove product");
    }
  };

  return (
    <div className="dashboard-panel">
      <div className="flex-between">
        <h1 className="mb-0">Manage Products</h1>
        <Link to="/admin/add-product" className="btn btn-primary">
          <i className="fas fa-plus" /> Add Product
        </Link>
      </div>

      <form onSubmit={handleSearch} className="mt-30" style={{ display: "flex", gap: 10, maxWidth: 400 }}>
        <input
          type="text"
          placeholder="Search products..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="submit" className="btn">
          Search
        </button>
      </form>

      {loading ? (
        <Loader label="Loading products..." />
      ) : products.length === 0 ? (
        <EmptyState icon="fa-basket-shopping" title="No products found" />
      ) : (
        <div className="table-wrap mt-30">
          <table className="data-table">
            <thead>
              <tr>
                <th></th>
                <th>Name</th>
                <th>Seller</th>
                <th>Category</th>
                <th>Price</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id}>
                  <td>
                    <img src={productImageUrl(p)} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 4 }} />
                  </td>
                  <td>
                    <Link to={`/products/${p._id}`}>{p.title}</Link>
                    <div className="muted" style={{ fontSize: "0.75rem" }}>{p.brand}</div>
                  </td>
                  <td>{p.seller?.name || "—"}</td>
                  <td>{p.category}</td>
                  <td>₹{p.price}</td>
                  <td>
                    <span className={`status status-${p.status === "available" ? "delivered" : "pending"}`}>
                      {p.status}
                    </span>
                  </td>
                  <td>
                    <button className="btn btn-danger btn-small" onClick={() => handleDelete(p._id)}>
                      <i className="fas fa-trash" />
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
