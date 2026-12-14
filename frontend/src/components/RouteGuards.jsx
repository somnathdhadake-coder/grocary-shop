import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "./Loader";

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader label="Checking your session..." />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  return <Outlet />;
}

export function AdminRoute() {
  const { isAdmin, loading, isAuthenticated, dashboardPath } = useAuth();
  if (loading) return <Loader label="Checking your session..." />;
  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) return <Navigate to={dashboardPath} replace />;
  return <Outlet />;
}

// Buyer dashboard. Sellers go to their own dashboard; admins are allowed in.
export function BuyerRoute() {
  const { isBuyer, isAdmin, loading, isAuthenticated, dashboardPath } = useAuth();
  if (loading) return <Loader label="Checking your session..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Admins may open the buyer area too (to see and use the buyer side).
  if (!isBuyer && !isAdmin) return <Navigate to={dashboardPath} replace />;
  return <Outlet />;
}

// Seller-only dashboard (admins may also access it to manage/inspect seller tools).
export function SellerRoute() {
  const { isSeller, loading, isAuthenticated, dashboardPath } = useAuth();
  if (loading) return <Loader label="Checking your session..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isSeller) return <Navigate to={dashboardPath} replace />;
  return <Outlet />;
}

export function GuestRoute() {
  const { isAuthenticated, loading, dashboardPath } = useAuth();
  if (loading) return <Loader label="Loading..." />;
  if (isAuthenticated) return <Navigate to={dashboardPath} replace />;
  return <Outlet />;
}

// Admin login page: bounce already-logged-in admins to /admin.
export function AdminGuestRoute() {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  if (loading) return <Loader label="Loading..." />;
  if (isAuthenticated && isAdmin) return <Navigate to="/admin" replace />;
  return <Outlet />;
}
