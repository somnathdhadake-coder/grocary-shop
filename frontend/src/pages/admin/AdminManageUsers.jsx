import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getAllUsers,
  createUser,
  updateUser,
  toggleBlockUser,
  toggleVerifySeller,
  deleteUser,
} from "../../api/admin";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import Loader from "../../components/Loader";

const TABS = [
  { key: "", label: "All" },
  { key: "buyer", label: "Buyers" },
  { key: "seller", label: "Sellers" },
  { key: "admin", label: "Admins" },
];

const EMPTY_FORM = { name: "", email: "", password: "", phone: "", role: "buyer", shopName: "" };

export default function AdminManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const { user: me } = useAuth();
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllUsers({ role, search: search.trim() });
      setUsers(res.data || []);
    } catch (err) {
      toast.error(err.message || "Could not load users");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, search]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const replaceUser = (u) => setUsers((list) => list.map((x) => (x._id === u._id ? u : x)));

  const run = async (fn, okMsg) => {
    try {
      const res = await fn();
      if (res?.data?._id) replaceUser(res.data);
      toast.success(typeof okMsg === "function" ? okMsg(res) : okMsg);
      return res;
    } catch (err) {
      toast.error(err.message || "Action failed");
    }
  };

  const handleRole = (u, newRole) => {
    if (newRole === u.role) return;
    if (!window.confirm(`Change ${u.name} from ${u.role} to ${newRole}?`)) return;
    run(() => updateUser(u._id, { role: newRole }), `${u.name} is now a ${newRole}`);
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Delete ${u.name}? This cannot be undone.`)) return;
    try {
      await deleteUser(u._id);
      setUsers((list) => list.filter((x) => x._id !== u._id));
      toast.success("User deleted");
    } catch (err) {
      toast.error(err.message || "Could not delete user");
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createUser(form);
      toast.success("User created");
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.message || "Could not create user");
    } finally {
      setSaving(false);
    }
  };

  const setField = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  return (
    <div className="dashboard-panel">
      <div className="flex-between">
        <h1 className="mb-0">Manage Buyers, Sellers &amp; Admins</h1>
        <button className="btn btn-primary btn-small" onClick={() => setShowForm((s) => !s)}>
          {showForm ? "Close" : "+ Add User"}
        </button>
      </div>
      <p className="muted">{users.length} users shown</p>

      {showForm && (
        <form className="dashboard-panel" onSubmit={handleCreate} style={{ marginTop: 16 }}>
          <div className="input-group">
            <label>Name</label>
            <input name="name" value={form.name} onChange={setField} required />
          </div>
          <div className="input-group">
            <label>Email</label>
            <input type="email" name="email" value={form.email} onChange={setField} required />
          </div>
          <div className="input-group">
            <label>Password (min 6)</label>
            <input type="password" name="password" value={form.password} onChange={setField} minLength={6} required />
          </div>
          <div className="input-group">
            <label>Phone</label>
            <input name="phone" value={form.phone} onChange={setField} />
          </div>
          <div className="input-group">
            <label>Role</label>
            <select name="role" value={form.role} onChange={setField}>
              <option value="buyer">Buyer</option>
              <option value="seller">Seller</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          {form.role === "seller" && (
            <div className="input-group">
              <label>Shop name</label>
              <input name="shopName" value={form.shopName} onChange={setField} />
            </div>
          )}
          <button className="btn btn-primary" disabled={saving}>
            {saving ? "Creating..." : "Create User"}
          </button>
        </form>
      )}

      <div className="flex-between mt-30">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`btn btn-small ${role === t.key ? "btn-primary" : ""}`}
              onClick={() => setRole(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Search name, email or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <Loader label="Loading users..." />
      ) : (
        <div className="table-wrap mt-30">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">No users found</td>
                </tr>
              )}
              {users.map((u) => {
                const self = u._id === me?._id;
                const verified = u.sellerProfile?.verifiedSeller;
                return (
                  <tr key={u._id}>
                    <td>
                      <Link to={`/admin/users/${u._id}`}>{u.name}</Link>
                      {u.role === "seller" && verified && <span title="Verified seller"> ✔</span>}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        value={u.role}
                        disabled={self}
                        onChange={(e) => handleRole(u, e.target.value)}
                      >
                        <option value="buyer">buyer</option>
                        <option value="seller">seller</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td>
                      <span className={`status ${u.isBlocked ? "status-cancelled" : "status-delivered"}`}>
                        {u.isBlocked ? "Blocked" : "Active"}
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <Link className="btn btn-small" to={`/admin/users/${u._id}`}>View</Link>
                      {u.role === "seller" && (
                        <button
                          className="btn btn-small"
                          onClick={() =>
                            run(() => toggleVerifySeller(u._id), (r) =>
                              r.data.sellerProfile?.verifiedSeller ? "Seller verified" : "Verification removed"
                            )
                          }
                        >
                          {verified ? "Unverify" : "Verify"}
                        </button>
                      )}
                      {u.role !== "admin" && (
                        <>
                          <button
                            className={`btn btn-small ${u.isBlocked ? "" : "btn-danger"}`}
                            onClick={() =>
                              run(() => toggleBlockUser(u._id), (r) => (r.data.isBlocked ? "User blocked" : "User unblocked"))
                            }
                          >
                            {u.isBlocked ? "Unblock" : "Block"}
                          </button>
                          <button className="btn btn-small btn-danger" onClick={() => handleDelete(u)}>
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
