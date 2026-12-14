import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export default function AdminLogin() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { adminLogin, logout, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // A logged-in buyer/seller must not stay logged in if admin login fails.
      if (isAuthenticated) logout();
      const user = await adminLogin(form.email.trim(), form.password);
      toast.success(`Welcome, ${user.name.split(" ")[0]}`);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Admin login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-section">
      <div className="login-container">
        <h1>
          <i className="fas fa-user-shield" /> Admin Login
        </h1>
        <p className="muted">Restricted area. Only administrators can sign in here.</p>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Admin Email</label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="admin@freshcart.com"
              autoComplete="username"
              required
            />
          </div>
          <div className="input-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? "Signing in..." : "Login as Admin"}
          </button>
        </form>
        <p className="login-links">
          New admin? <Link to="/admin/register">Register as admin</Link>
          <br />
          Not an admin? <Link to="/login">Buyer / Seller login</Link>
        </p>
      </div>
    </section>
  );
}
