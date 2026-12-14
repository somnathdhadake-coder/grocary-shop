import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getProductById, getProductReviews, addReview, packLabel, expiryLabel } from "../api/products";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import Loader from "../components/Loader";
import StarRating from "../components/StarRating";

const WISHLIST_KEY = "gc_wishlist_v1";

function getWishlist() {
  try {
    return JSON.parse(localStorage.getItem(WISHLIST_KEY)) || [];
  } catch {
    return [];
  }
}
function setWishlist(list) {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(list));
}

export default function ProductDetails() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [adding, setAdding] = useState(false);
  const [inWishlist, setInWishlist] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");

  const { isAuthenticated, user } = useAuth();
  const { add } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [productRes, reviewRes] = await Promise.all([getProductById(id), getProductReviews(id).catch(() => ({ data: [] }))]);
        if (!cancelled) {
          setProduct(productRes.data);
          setReviews(reviewRes.data || []);
          setInWishlist(getWishlist().includes(id));
        }
      } catch (err) {
        if (!cancelled) toast.error(err.message || "Failed to load product");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      toast.info("Please login to add items to your cart");
      navigate("/login", { state: { from: { pathname: `/products/${id}` } } });
      return;
    }
    setAdding(true);
    try {
      await add(id, 1);
      toast.success("Added to cart");
    } catch (err) {
      toast.error(err.message || "Could not add to cart");
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = async () => {
    await handleAddToCart();
    if (isAuthenticated) navigate("/cart");
  };

  const toggleWishlist = () => {
    const list = getWishlist();
    let next;
    if (list.includes(id)) {
      next = list.filter((x) => x !== id);
      toast.info("Removed from wishlist");
    } else {
      next = [...list, id];
      toast.success("Added to wishlist");
    }
    setWishlist(next);
    setInWishlist(!inWishlist);
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setReviewError("");
    if (!isAuthenticated) {
      navigate("/login", { state: { from: { pathname: `/products/${id}` } } });
      return;
    }
    setSubmittingReview(true);
    try {
      await addReview(id, reviewForm);
      const reviewRes = await getProductReviews(id);
      setReviews(reviewRes.data || []);
      setReviewForm({ rating: 5, comment: "" });
      toast.success("Review submitted");
    } catch (err) {
      setReviewError(err.message || "Could not submit review");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) return <Loader label="Loading product details..." />;
  if (!product)
    return (
      <div className="page-wrap text-center">
        <h2>Product not found</h2>
        <Link to="/products" className="btn btn-primary" style={{ marginTop: 20, display: "inline-block" }}>
          Back to Products
        </Link>
      </div>
    );

  const images = product.images?.length
    ? product.images
    : [{ url: `https://placehold.co/600x600/e8f3ec/2f855a?text=${encodeURIComponent(product.title)}` }];

  const alreadyOwn = product.seller && user && (product.seller._id === user._id || product.seller === user._id);

  return (
    <section className="details-section">
      <nav className="breadcrumb">
        <Link to="/">Home</Link> / <Link to="/products">Products</Link> / <span>{product.title}</span>
      </nav>

      <div className="details-container">
        <div className="product-images">
          <div className="product-image product-image-front" data-label="Cover">
            <img src={images[activeImg]?.url} alt={product.title} />
          </div>
        </div>

        <div className="product-info">
          <h1>{product.title}</h1>
          <p className="muted">by {product.brand}</p>
          {product.ratingAvg > 0 && (
            <StarRating value={product.ratingAvg} count={product.numReviews} size="1.1rem" />
          )}

          {images.length > 1 && (
            <div className="product-thumb-row">
              {images.map((img, i) => (
                <img
                  key={i}
                  src={img.url}
                  alt=""
                  className={i === activeImg ? "active-thumb" : ""}
                  onClick={() => setActiveImg(i)}
                />
              ))}
            </div>
          )}

          <p className="pack-size" style={{ fontSize: "1rem" }}>{packLabel(product)}</p>

          <p className="price">
            <i className="fas fa-indian-rupee-sign" /> {product.price}
            {product.mrp > product.price && (
              <s style={{ marginLeft: 10, fontSize: "0.7em", opacity: 0.6 }}>₹{product.mrp}</s>
            )}
          </p>

          {(() => {
            const expiry = expiryLabel(product);
            return expiry ? <div className={`expiry-note expiry-${expiry.tone}`}>{expiry.text}</div> : null;
          })()}

          <p className="description">{product.description}</p>

          <div className="chip-row">
            <span className="chip active">{product.category}</span>
            <span className={`chip veg-chip ${product.isVegetarian ? "veg" : "nonveg"}`}>
              {product.isVegetarian ? "Veg" : "Non-Veg"}
            </span>
            <span className="chip">{product.storage}</span>
            {product.isOrganic && <span className="chip">Organic</span>}
            {product.stock > 0 ? (
              <span className="chip">{product.stock} in stock</span>
            ) : (
              <span className="chip">Out of stock</span>
            )}
          </div>

          {product.seller && (
            <div className="seller-info">
              <h3>Seller Details</h3>
              <p>Name: {product.seller.name}</p>
              {product.seller.sellerProfile?.shopName && <p>Shop: {product.seller.sellerProfile.shopName}</p>}
              {product.seller.email && <p>Email: {product.seller.email}</p>}
            </div>
          )}

          <div className="detail-buttons">
            <button
              id="addCartBtn"
              onClick={handleAddToCart}
              disabled={adding || product.status !== "available" || alreadyOwn}
            >
              {adding ? "Adding..." : "Add To Cart"}
            </button>
            <button id="buyBtn" onClick={handleBuyNow} disabled={product.status !== "available" || alreadyOwn}>
              Buy Now
            </button>
            <button id="wishlistBtn" onClick={toggleWishlist}>
              <i className={`fas fa-heart`} style={{ color: inWishlist ? "#ef4444" : undefined }} />{" "}
              {inWishlist ? "Wishlisted" : "Wishlist"}
            </button>
          </div>
          {product.status !== "available" && <p className="small-note">This product is currently {product.status}.</p>}
        </div>
      </div>

      <div className="reviews-section">
        <h2>Reviews {reviews.length > 0 && `(${reviews.length})`}</h2>
        {reviews.length === 0 ? (
          <p className="muted">No reviews yet. Be the first to review this product.</p>
        ) : (
          reviews.map((r) => (
            <div key={r._id} className="review-item">
              <div className="review-item-head">
                <strong>{r.user?.name || "Anonymous"}</strong>
                <span className="review-date">{new Date(r.createdAt).toLocaleDateString()}</span>
              </div>
              <StarRating value={r.rating} size="0.9rem" />
              {r.comment && <p style={{ marginTop: 8 }}>{r.comment}</p>}
            </div>
          ))
        )}

        <form className="review-form" onSubmit={submitReview}>
          <h3>Write a Review</h3>
          {reviewError && <div className="form-error">{reviewError}</div>}
          <div className="input-group">
            <label>Your Rating</label>
            <StarRating
              value={reviewForm.rating}
              interactive
              size="1.4rem"
              onChange={(v) => setReviewForm((f) => ({ ...f, rating: v }))}
            />
          </div>
          <div className="input-group">
            <label>Comment</label>
            <textarea
              rows={4}
              placeholder="Share your thoughts about this product..."
              value={reviewForm.comment}
              onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submittingReview}>
            {submittingReview ? "Submitting..." : "Submit Review"}
          </button>
        </form>
      </div>
    </section>
  );
}
