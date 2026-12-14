import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { productImageUrl, packLabel, expiryLabel, discountPercent } from "../api/products";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import StarRating from "./StarRating";

export default function ProductCard({ product }) {
  const id = product._id || product.id;
  const [adding, setAdding] = useState(false);
  const { isAuthenticated } = useAuth();
  const { add } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const expiry = expiryLabel(product);
  const off = discountPercent(product);
  const soldOut = product.status !== "available" || product.stock <= 0;

  const handleAdd = async () => {
    if (!isAuthenticated) {
      toast.info("Please login to start a basket");
      navigate("/login", { state: { from: { pathname: `/products/${id}` } } });
      return;
    }
    setAdding(true);
    try {
      await add(id, 1);
      toast.success(`${product.title} added to basket`);
    } catch (err) {
      toast.error(err.message || "Could not add to basket");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="product-item">
      <Link to={`/products/${id}`} className="product-item-image">
        <img src={productImageUrl(product)} alt={product.title} loading="lazy" />
        {off > 0 && <span className="discount-flag">{off}% off</span>}
        {soldOut && <span className="soldout-overlay">Out of stock</span>}
      </Link>

      <div className="product-item-body">
        {typeof product.isVegetarian === "boolean" && (
          <span className={`food-mark food-mark-${product.isVegetarian ? "veg" : "nonveg"}`}>
            <span />
          </span>
        )}
        {product.isOrganic && <span className="organic-tag">Organic</span>}

        <h3>
          <Link to={`/products/${id}`}>{product.title}</Link>
        </h3>
        <p className="product-brand">{product.brand}</p>
        <p className="pack-size">{packLabel(product)}</p>

        {expiry && <p className={`expiry-note expiry-${expiry.tone}`}>{expiry.text}</p>}

        <p className="price-row">
          <i className="fas fa-indian-rupee-sign" /> {product.price}
          {product.mrp > product.price && <s className="mrp">₹{product.mrp}</s>}
        </p>

        {product.ratingAvg > 0 && (
          <StarRating value={product.ratingAvg} count={product.numReviews} size="0.85rem" />
        )}

        <div className="product-btns">
          <button className="btn btn-primary btn-small" onClick={handleAdd} disabled={adding || soldOut}>
            {soldOut ? "Out of stock" : adding ? "Adding…" : "Add to basket"}
          </button>
        </div>
      </div>
    </div>
  );
}
