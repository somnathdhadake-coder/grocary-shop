import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import AdminBackBar from "../../components/AdminBackBar";

export default function SellerLayout() {
  const { user, logout, isAdmin } = useAuth();

  return (
    <section className="dashboard-section">
      <aside className="dashboard-sidebar">
        <div className="dashboard-user">
          <i className="fas fa-user-circle" />
          <h3>{user?.name}</h3>
          <span className="muted">{user?.email}</span>
          <span className="role-badge">{user?.role}</span>
        </div>
        <nav className="dashboard-nav">
          {isAdmin && (
            <NavLink to="/admin" end>
              <i className="fas fa-arrow-left" /> Back to Admin
            </NavLink>
          )}
          <NavLink to="/seller" end>
            <i className="fas fa-gauge" /> Overview
          </NavLink>
          <NavLink to="/seller/listings">
            <i className="fas fa-basket-shopping" /> My Listings
          </NavLink>
          <NavLink to="/seller/orders">
            <i className="fas fa-truck" /> Orders To Fulfil
          </NavLink>
          <NavLink to="/seller/acknowledgements">
            <i className="fas fa-receipt" /> Sale Acknowledgements
          </NavLink>
          <NavLink to="/seller/profile">
            <i className="fas fa-user-pen" /> Profile Settings
          </NavLink>
          <button className="dashboard-logout" onClick={logout}>
            <i className="fas fa-right-from-bracket" /> Logout
          </button>
        </nav>
      </aside>
      <div className="dashboard-content">
        <AdminBackBar label="seller view" />
        <Outlet />
      </div>
    </section>
  );
}
