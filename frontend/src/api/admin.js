import { api } from "./client";

// GET /api/admin/stats
export const getAdminStats = () => api.get("/admin/stats");

// GET /api/admin/users?role=&search=
export const getAllUsers = ({ role, search } = {}) => {
  const q = new URLSearchParams(
    Object.entries({ role, search }).filter(([, v]) => v)
  ).toString();
  return api.get(`/admin/users${q ? `?${q}` : ""}`);
};

// POST /api/admin/users
export const createUser = (payload) => api.post("/admin/users", payload);

// GET /api/admin/users/:id  (profile + buyer orders + seller listings/orders)
export const getUserDetail = (id) => api.get(`/admin/users/${id}`);

// PUT /api/admin/users/:id  { name, phone, role, isVerified }
export const updateUser = (id, payload) => api.put(`/admin/users/${id}`, payload);

// PUT /api/admin/users/:id/block
export const toggleBlockUser = (id) => api.put(`/admin/users/${id}/block`, {});

// PUT /api/admin/users/:id/verify-seller
export const toggleVerifySeller = (id) => api.put(`/admin/users/${id}/verify-seller`, {});

// DELETE /api/admin/users/:id
export const deleteUser = (id) => api.del(`/admin/users/${id}`);
