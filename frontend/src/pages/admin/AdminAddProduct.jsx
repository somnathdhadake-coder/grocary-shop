import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createProduct, CATEGORIES, UNITS, STORAGE_TYPES } from "../../api/products";
import { useToast } from "../../context/ToastContext";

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

export default function AdminAddProduct() {
  const [form, setForm] = useState(initialForm);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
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
    if (Number(form.price) <= 0) {
      setError("Please enter a valid price.");
      return;
    }
    if (form.expiryDate && new Date(form.expiryDate).getTime() < Date.now()) {
      setError("Expiry date cannot be in the past.");
      return;
    }
    setSubmitting(true);
    try {
      await createProduct(
        { ...form, mrp: form.mrp || undefined, expiryDate: form.expiryDate || undefined },
        images
      );
      toast.success("Product listed successfully!");
      navigate("/admin/products");
    } catch (err) {
      setError(err.message || "Could not create the listing.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-panel">
      <h1>Add New Product</h1>
      <p className="muted">List a grocery item on behalf of the platform.</p>
      {error && <div className="form-error">{error}</div>}

      <form onSubmit={handleSubmit} style={{ maxWidth: 700 }}>
        <div className="input-row">
          <div className="input-group">
            <label>Product name *</label>
            <input name="title" value={form.title} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label>Brand *</label>
            <input name="brand" value={form.brand} onChange={handleChange} required />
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
          </div>
        </div>

        <label className="checkbox-inline">
          <input type="checkbox" name="isOrganic" checked={form.isOrganic} onChange={handleChange} />
          Certified organic
        </label>

        <div className="input-group">
          <label>Product images (up to 5)</label>
          <input type="file" accept="image/*" multiple onChange={handleFiles} />
          {previews.length > 0 && (
            <div className="file-input-preview">
              {previews.map((src, i) => (
                <img key={i} src={src} alt="" />
              ))}
            </div>
          )}
        </div>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Listing…" : "List product"}
        </button>
      </form>
    </div>
  );
}
