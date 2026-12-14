import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getProducts, CATEGORIES, STORAGE_TYPES } from "../api/products";
import ProductCard from "../components/ProductCard";
import Loader, { EmptyState } from "../components/Loader";

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState(params.get("keyword") || "");

  const category = params.get("category") || "";
  const storage = params.get("storage") || "";
  const sortBy = params.get("sortBy") || "-createdAt";
  const page = Number(params.get("page") || 1);

  useEffect(() => {
    setKeyword(params.get("keyword") || "");
  }, [params]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await getProducts({
          keyword: params.get("keyword") || undefined,
          category: category || undefined,
          storage: storage || undefined,
          sortBy,
          page,
          limit: 12,
        });
        if (!cancelled) {
          setProducts(res.data || []);
          setMeta({ page: res.page || 1, pages: res.pages || 1, total: res.total || 0 });
        }
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.toString()]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setParams(next);
  };

  const goToPage = (p) => {
    const next = new URLSearchParams(params);
    next.set("page", p);
    setParams(next);
  };

  const submitSearch = (e) => {
    e.preventDefault();
    updateParam("keyword", keyword.trim());
  };

  return (
    <section className="products-page">
      <h1>Browse Groceries</h1>

      <form className="product-search" onSubmit={submitSearch}>
        <input
          type="text"
          placeholder="Search by title or brand..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <select value={category} onChange={(e) => updateParam("category", e.target.value)}>
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={storage} onChange={(e) => updateParam("storage", e.target.value)}>
          <option value="">Any Storage</option>
          {STORAGE_TYPES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={sortBy} onChange={(e) => updateParam("sortBy", e.target.value)}>
          <option value="-createdAt">Newest First</option>
          <option value="price">Price: Low to High</option>
          <option value="-price">Price: High to Low</option>
          <option value="-ratingAvg">Top Rated</option>
        </select>
        <button type="submit">Search</button>
      </form>

      {loading ? (
        <Loader label="Loading products..." />
      ) : products.length === 0 ? (
        <EmptyState
          icon="fa-basket-shopping"
          title="No products found"
          message="Try adjusting your search or filters, or check back soon for new listings."
        />
      ) : (
        <>
          <p className="muted" style={{ margin: "10px 0 20px" }}>
            Showing {products.length} of {meta.total} products
          </p>
          <div className="products-grid">
            {products.map((b) => (
              <ProductCard key={b._id} product={b} />
            ))}
          </div>

          {meta.pages > 1 && (
            <div className="pagination">
              <button disabled={meta.page <= 1} onClick={() => goToPage(meta.page - 1)}>
                <i className="fas fa-chevron-left" />
              </button>
              {Array.from({ length: meta.pages }, (_, i) => i + 1).map((p) => (
                <button key={p} className={p === meta.page ? "active" : ""} onClick={() => goToPage(p)}>
                  {p}
                </button>
              ))}
              <button disabled={meta.page >= meta.pages} onClick={() => goToPage(meta.page + 1)}>
                <i className="fas fa-chevron-right" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
