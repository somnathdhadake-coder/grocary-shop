import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Shown only to admins who are viewing the buyer or seller dashboard.
export default function AdminBackBar({ label }) {
  const { isAdmin } = useAuth();
  if (!isAdmin) return null;
  return (
    <div
      className="flex-between"
      style={{
        background: "rgba(34,197,94,0.12)",
        border: "1px solid rgba(34,197,94,0.3)",
        padding: "10px 14px",
        borderRadius: 8,
        marginBottom: 16,
      }}
    >
      <span>
        <i className="fas fa-user-shield" /> Admin mode: viewing {label}
      </span>
      <Link to="/admin" className="btn btn-small btn-primary">
        &larr; Back to Admin
      </Link>
    </div>
  );
}
