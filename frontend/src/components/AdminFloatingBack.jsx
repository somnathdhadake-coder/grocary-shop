import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Floating "Back to Admin" button: shown to admins on every page that is not
// already inside the admin area (home, products, cart, buyer/seller views...).
export default function AdminFloatingBack() {
  const { isAdmin } = useAuth();
  const { pathname } = useLocation();

  if (!isAdmin || pathname.startsWith("/admin")) return null;

  return (
    <Link
      to="/admin"
      className="btn btn-primary"
      style={{
        position: "fixed",
        left: 16,
        bottom: 16,
        zIndex: 1000,
        boxShadow: "0 4px 14px rgba(0,0,0,0.4)",
      }}
    >
      <i className="fas fa-arrow-left" /> Back to Admin
    </Link>
  );
}
