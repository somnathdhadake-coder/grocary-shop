import { useEffect, useState } from "react";
import { getProductById } from "../../api/products";
import ProductCard from "../../components/ProductCard";
import Loader, { EmptyState } from "../../components/Loader";
import { Link } from "react-router-dom";

const WISHLIST_KEY = "gc_wishlist_v1";

export default function BuyerWishlist() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let ids = [];
      try {
        ids = JSON.parse(localStorage.getItem(WISHLIST_KEY)) || [];
      } catch {
        ids = [];
      }
      try {
        const results = await Promise.all(
          ids.map((id) => getProductById(id).then((r) => r.data).catch(() => null))
        );
        if (!cancelled) setProducts(results.filter(Boolean));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <Loader label="Loading your wishlist..." />;

  return (
    <div className="dashboard-panel">
      <h1>My Wishlist</h1>
      {products.length === 0 ? (
        <EmptyState
          icon="fa-heart"
          title="Your wishlist is empty"
          message="Tap the heart icon on any product to save it here for later."
          action={
            <Link to="/products" className="btn btn-primary" style={{ marginTop: 16, display: "inline-block" }}>
              Browse Groceries
            </Link>
          }
        />
      ) : (
        <div className="wishlist-grid">
          {products.map((b) => (
            <ProductCard key={b._id} product={b} />
          ))}
        </div>
      )}
    </div>
  );
}
