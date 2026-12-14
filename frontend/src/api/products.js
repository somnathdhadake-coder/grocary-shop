import { api, API_BASE_URL, getToken } from "./client";

// GET /api/products?keyword=&category=&minPrice=&maxPrice=&storage=&organic=&inStock=&expiringInDays=&sortBy=&page=&limit=
export const getProducts = (params = {}) => {
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== null)
  ).toString();
  return api.get(`/products${query ? `?${query}` : ""}`);
};

// GET /api/products/:id
export const getProductById = (id) => api.get(`/products/${id}`);

// GET /api/products/meta — categories/units/storage types used by the listing forms
export const getProductMeta = () => api.get("/products/meta");

// GET /api/products/seller/my-listings
export const getMyListings = () => api.get("/products/seller/my-listings");

// POST /api/products (multipart, field name "images", up to 5)
export const createProduct = async (fields, imageFiles = []) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") form.append(key, value);
  });
  imageFiles.forEach((file) => form.append("images", file));

  const token = getToken();
  const res = await fetch(`${API_BASE_URL}/products`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Failed to create grocery listing");
  return data;
};

// PUT /api/products/:id
export const updateProduct = (id, payload) => api.put(`/products/${id}`, payload);

// DELETE /api/products/:id
export const deleteProduct = (id) => api.del(`/products/${id}`);

// POST /api/products/:productId/reviews
export const addReview = (productId, payload) => api.post(`/products/${productId}/reviews`, payload);

// GET /api/products/:productId/reviews
export const getProductReviews = (productId) => api.get(`/products/${productId}/reviews`);

// Mirrors Product.CATEGORIES / UNITS / STORAGE_TYPES on the backend — also
// available live from getProductMeta() if the two ever drift.
export const CATEGORIES = [
  "Fruits & Vegetables",
  "Dairy & Eggs",
  "Bakery",
  "Staples & Grains",
  "Spices & Masala",
  "Oils & Ghee",
  "Snacks & Namkeen",
  "Beverages",
  "Frozen Foods",
  "Meat & Seafood",
  "Personal Care",
  "Household & Cleaning",
  "Baby Care",
  "Other",
];

export const UNITS = ["kg", "g", "litre", "ml", "piece", "pack", "dozen", "bundle"];

export const STORAGE_TYPES = ["Ambient", "Refrigerated", "Frozen"];

export function productImageUrl(product) {
  const first = product?.images?.[0]?.url;
  return (
    first ||
    `https://placehold.co/400x400/e8f3ec/2f855a?text=${encodeURIComponent(product?.title || "Grocery")}`
  );
}

// "500 g", "1 litre", "6 piece" — the server sends this as a virtual, but the
// order-line snapshot may not, so fall back to building it here.
export function packLabel(product) {
  if (!product) return "";
  if (product.packLabel) return product.packLabel;
  if (product.packSize && product.unit) return `${product.packSize} ${product.unit}`;
  return product?.unit || "";
}

// Days until expiry: negative = already expired, null = non-perishable
// (the seller left the field blank, e.g. loose vegetables).
export function daysToExpiry(product) {
  if (typeof product?.daysToExpiry === "number") return product.daysToExpiry;
  if (!product?.expiryDate) return null;
  return Math.ceil((new Date(product.expiryDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

// One short phrase describing shelf life, plus a severity the UI can colour by.
export function expiryLabel(product) {
  const days = daysToExpiry(product);
  if (days === null) return null;
  if (days < 0) return { text: "Expired", tone: "danger" };
  if (days === 0) return { text: "Use today", tone: "danger" };
  if (days <= 2) return { text: `${days} day${days === 1 ? "" : "s"} left`, tone: "warn" };
  if (days <= 7) return { text: `Best before ${days} days`, tone: "warn" };
  return { text: `Best before ${new Date(product.expiryDate).toLocaleDateString("en-IN")}`, tone: "ok" };
}

export function discountPercent(product) {
  if (!product?.mrp || product.mrp <= product.price) return 0;
  return Math.round(((product.mrp - product.price) / product.mrp) * 100);
}
