import { api } from "./client";

// POST /api/auth/register -> { success, data: { _id, name, email, role, token } }
export const registerUser = (payload) => api.post("/auth/register", payload);

// POST /api/auth/login -> { success, data: { _id, name, email, role, token } }
export const loginUser = (payload) => api.post("/auth/login", payload);

// GET /api/auth/profile -> { success, data: user }
export const getProfile = () => api.get("/auth/profile");

// PUT /api/auth/profile -> { success, data: user }
export const updateProfile = (payload) => api.put("/auth/profile", payload);

// POST /api/auth/admin/login -> admin accounts only
export const adminLoginUser = (payload) => api.post("/auth/admin/login", payload);

// POST /api/auth/admin/register { name, email, password, phone, adminKey }
export const adminRegisterUser = (payload) => api.post("/auth/admin/register", payload);
