import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

export default function AdminRegister() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    adminKey: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { adminRegister, logout, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 6) return setError("Password must be at least 6 characters");
    if (form.password !== form.confirm) return setError("Passwords do not match");

    setLoading(true);
    try {
      if (isAuthenticated) logout();
      const user = await adminRegister({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        adminKey: form.adminKey,
      });
      toast.success(`Admin account created. Welcome, ${user.name.split(" ")[0]}`);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Admin registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-section">
      <div className="login-container">
        <h1>
          <i className="fas fa-user-shield" /> Admin Registration
        </h1>
        <p className="muted">You need the admin registration key to create an admin account.</p>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Full Name</label>
            <input name="name" value={form.name} onChange={handleChange} required />
          </div>
          <div className="input-group">
            <label>Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} autoComplete="username" required />
          </div>
          <div className="input-group">
            <label>Phone (optional)</label>
            <input name="phone" value={form.phone} onChange={handleChange} />
          </div>
          <div className="input-group">
            <label>Password (min 6 characters)</label>
            <input type="password" name="password" value={form.password} onChange={handleChange} autoComplete="new-password" required />
          </div>
          <div className="input-group">
            <label>Confirm Password</label>
            <input type="password" name="confirm" value={form.confirm} onChange={handleChange} autoComplete="new-password" required />
          </div>
          <div className="input-group">
            <label>Admin Registration Key</label>
            <input type="password" name="adminKey" value={form.adminKey} onChange={handleChange} placeholder="Secret key from backend/.env" required />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? "Creating account..." : "Register as Admin"}
          </button>
        </form>
        <p className="login-links">
          Already an admin? <Link to="/admin/login">Admin login</Link>
        </p>
      </div>
    </section>
  );
}
