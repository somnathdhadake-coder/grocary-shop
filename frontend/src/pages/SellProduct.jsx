import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createProduct, CATEGORIES, UNITS, STORAGE_TYPES } from "../api/products";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const initialForm = {
  title: "",
  brand: "",
  sku: "",
  description: "",
  category: CATEGORIES[0],
  unit: "kg",
  packSize: 1,
  isVegetarian: true,
  storage: "Ambient",
  isOrganic: false,
  fssaiLicense: "",
  expiryDate: "",
  mrp: "",
  price: "",
  stock: 10,
};

export default function SellProduct() {
  const [form, setForm] = useState(initialForm);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { isAuthenticated, isSeller } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, type, value, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  const handleFiles = (e) => {
    const files = Array.from(e.target.files).slice(0, 5);
    setImages(files);
    setPreviews(files.map((f) => URL.createObjectURL(f)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!isAuthenticated) {
      navigate("/login", { state: { from: { pathname: "/sell-product" } } });
      return;
    }
    if (!isSeller) {
      setError("Only seller accounts can list groceries. Register as a seller to continue.");
      return;
    }
    if (Number(form.price) <= 0) {
      setError("Please enter a valid selling price.");
      return;
    }
    if (form.expiryDate && new Date(form.expiryDate).getTime() < Date.now()) {
      setError("Expiry date cannot be in the past.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await createProduct(
        { ...form, mrp: form.mrp || undefined, expiryDate: form.expiryDate || undefined },
        images
      );
      toast.success("Your grocery listing is live!");
      navigate(`/products/${res.data._id}`);
    } catch (err) {
      setError(err.message || "Could not list your product. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="sell-product-section">
      <div className="sell-product-container">
        <span className="section-tag">List a grocery item</span>
        <h1>Sell On FreshCart</h1>
        <p className="muted">Fill in the details below to list your product on the FreshCart marketplace.</p>

        {!isAuthenticated && (
          <div className="form-error">
            You need to be logged in as a seller to list a product. <a href="/login">Login</a> or{" "}
            <a href="/register">create a seller account</a>.
          </div>
        )}
        {isAuthenticated && !isSeller && (
          <div className="form-error">
            Your account is registered as a buyer. Only seller accounts can list groceries for sale.
          </div>
        )}
        {error && <div className="form-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="input-row">
            <div className="input-group">
              <label>Product name *</label>
              <input name="title" value={form.title} onChange={handleChange} placeholder="e.g. Tomatoes (Desi)" required />
            </div>
            <div className="input-group">
              <label>Brand *</label>
              <input name="brand" value={form.brand} onChange={handleChange} placeholder="e.g. Local / Unbranded" required />
            </div>
          </div>

          <div className="input-row">
            <div className="input-group">
              <label>Category *</label>
              <select name="category" value={form.category} onChange={handleChange} required>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>SKU</label>
              <input name="sku" value={form.sku} onChange={handleChange} />
            </div>
          </div>

          <div className="input-group">
            <label>Description *</label>
            <textarea rows={4} name="description" value={form.description} onChange={handleChange} required />
          </div>

          <h2>Pack &amp; pricing</h2>
          <div className="input-row">
            <div className="input-group">
              <label>Pack size *</label>
              <input type="number" min="0.01" step="0.01" name="packSize" value={form.packSize} onChange={handleChange} required />
            </div>
            <div className="input-group">
              <label>Unit *</label>
              <select name="unit" value={form.unit} onChange={handleChange} required>
                {UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="input-row">
            <div className="input-group">
              <label>MRP (₹)</label>
              <input type="number" min="0" name="mrp" value={form.mrp} onChange={handleChange} />
            </div>
            <div className="input-group">
              <label>Selling price (₹) *</label>
              <input type="number" min="1" name="price" value={form.price} onChange={handleChange} required />
            </div>
            <div className="input-group">
              <label>Stock</label>
              <input type="number" min="0" name="stock" value={form.stock} onChange={handleChange} />
            </div>
          </div>

          <h2>Food &amp; storage</h2>
          <div className="input-row">
            <div className="input-group">
              <label className="checkbox-inline">
                <input type="checkbox" name="isVegetarian" checked={form.isVegetarian} onChange={handleChange} />
                Vegetarian
              </label>
            </div>
            <div className="input-group">
              <label>Storage *</label>
              <select name="storage" value={form.storage} onChange={handleChange} required>
                {STORAGE_TYPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="input-group">
              <label>Best before / expiry</label>
              <input type="date" name="expiryDate" value={form.expiryDate} onChange={handleChange} />
              <p className="helper-text">Leave blank for non-perishables (oil, spices, household items).</p>
            </div>
          </div>
          <div className="input-row">
            <label className="checkbox-inline">
              <input type="checkbox" name="isOrganic" checked={form.isOrganic} onChange={handleChange} />
              Certified organic
            </label>
            <div className="input-group">
              <label>FSSAI license no. (if applicable)</label>
              <input name="fssaiLicense" value={form.fssaiLicense} onChange={handleChange} />
            </div>
          </div>

          <div className="input-group">
            <label>Product images (up to 5)</label>
            <input type="file" accept="image/*" multiple onChange={handleFiles} />
            <p className="helper-text">Clear photos of the actual product help it sell faster.</p>
            {previews.length > 0 && (
              <div className="file-input-preview">
                {previews.map((src, i) => (
                  <img key={i} src={src} alt="" />
                ))}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? "Listing your product…" : "List product for sale"}
          </button>
        </form>
      </div>
    </section>
  );
}
