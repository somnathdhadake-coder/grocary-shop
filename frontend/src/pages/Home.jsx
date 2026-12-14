import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getProducts, CATEGORIES } from "../api/products";
import Loader from "../components/Loader";

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getProducts({ limit: 4, sortBy: "-createdAt" });
        if (!cancelled) setProducts(res.data || []);
      } catch {
        if (!cancelled) setProducts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/products${keyword.trim() ? `?keyword=${encodeURIComponent(keyword.trim())}` : ""}`);
  };

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <span className="section-tag">India's Fresh Grocery Marketplace</span>
          <h1>Fresh Groceries Delivered To Your Door</h1>
          <p>Farm-fresh fruits, vegetables, dairy and daily staples — ordered online, paid securely, delivered to your door.</p>
          <div className="hero-buttons">
            <Link to="/products" className="btn btn-primary">
              Shop Groceries
            </Link>
            <Link to="/sell-product" className="btn">
              Sell Your Groceries
            </Link>
          </div>
          <div className="hero-stats-inline">
            <div>
              <strong>500+</strong>
              <span>Items Listed</span>
            </div>
            <div>
              <strong>300+</strong>
              <span>Happy Customers</span>
            </div>
            <div>
              <strong>150+</strong>
              <span>Orders Delivered</span>
            </div>
            <div>
              <strong>99%</strong>
              <span>Satisfaction</span>
            </div>
          </div>
        </div>
      </section>

      <section className="search-section">
        <h2>Search Products</h2>
        <form className="search-box" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Search for rice, milk, apples, atta…"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <button type="submit">Search</button>
        </form>
      </section>

      <section className="featured-products">
        <h2>Fresh Picks For You</h2>
        {loading ? (
          <Loader label="Fetching today's fresh picks..." />
        ) : products.length === 0 ? (
          <p className="text-center muted">
            No groceries available yet.{" "}
            <Link to="/sell-product">Be the first to list one!</Link>
          </p>
        ) : (
          <div className="product-container">
            {products.map((b) => (
              <FeaturedCard key={b._id} product={b} />
            ))}
          </div>
        )}
      </section>

      <section className="categories">
        <h2>Shop By Category</h2>
        <div className="category-grid">
          {CATEGORIES.slice(0, 8).map((c) => (
            <Link key={c} to={`/products?category=${encodeURIComponent(c)}`} className="category-card">
              {c}
            </Link>
          ))}
        </div>
      </section>

      <section className="stats">
        <div className="stat-card">
          <h2>500+</h2>
          <p>Items Listed</p>
        </div>
        <div className="stat-card">
          <h2>300+</h2>
          <p>Happy Customers</p>
        </div>
        <div className="stat-card">
          <h2>150+</h2>
          <p>Orders Delivered</p>
        </div>
        <div className="stat-card">
          <h2>99%</h2>
          <p>Satisfaction</p>
        </div>
      </section>

      <section className="how-it-works">
        <h2>How It Works</h2>
        <div className="steps">
          <div className="step">
            <i className="fas fa-user-plus" />
            <h3>Register</h3>
          </div>
          <div className="step">
            <i className="fas fa-basket-shopping" />
            <h3>Find Groceries</h3>
          </div>
          <div className="step">
            <i className="fas fa-cart-plus" />
            <h3>Add To Cart</h3>
          </div>
          <div className="step">
            <i className="fas fa-credit-card" />
            <h3>Checkout</h3>
          </div>
        </div>
      </section>
    </>
  );
}

function FeaturedCard({ product }) {
  const id = product._id;
  const img =
    product.images?.[0]?.url ||
    `https://placehold.co/300x400/e8f3ec/2f855a?text=${encodeURIComponent(product.title)}`;
  return (
    <div className="product-card">
      <img src={img} alt={product.title} loading="lazy" />
      <h3>{product.title}</h3>
      <p className="muted small">{product.brand}</p>
      <p>
        <i className="fas fa-indian-rupee-sign" /> {product.price}
      </p>
      <Link to={`/products/${id}`}>
        <button>View Details</button>
      </Link>
    </div>
  );
}
