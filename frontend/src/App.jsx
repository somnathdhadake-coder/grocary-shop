import { useEffect } from "react";
import { Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ChatBot from "./components/ChatBot";
import AdminFloatingBack from "./components/AdminFloatingBack";
import { useToast } from "./context/ToastContext";
import { ProtectedRoute, BuyerRoute, SellerRoute, AdminRoute, GuestRoute, AdminGuestRoute } from "./components/RouteGuards";

import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Payment from "./pages/Payment";
import PaymentAcknowledgement from "./pages/PaymentAcknowledgement";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import About from "./pages/About";
import Contact from "./pages/Contact";
import SellProduct from "./pages/SellProduct";
import TrackOrder from "./pages/TrackOrder";
import NotFound from "./pages/NotFound";

import BuyerLayout from "./pages/buyer/BuyerLayout";
import BuyerOverview from "./pages/buyer/BuyerOverview";
import BuyerOrders from "./pages/buyer/BuyerOrders";
import BuyerWishlist from "./pages/buyer/BuyerWishlist";
import ProfileSettings from "./pages/shared/ProfileSettings";
import Acknowledgements from "./pages/shared/Acknowledgements";

import SellerLayout from "./pages/seller/SellerLayout";
import SellerOverview from "./pages/seller/SellerOverview";
import SellerListings from "./pages/seller/SellerListings";
import SellerOrders from "./pages/seller/SellerOrders";

import AdminLogin from "./pages/admin/AdminLogin";
import AdminRegister from "./pages/admin/AdminRegister";
import AdminUserDetail from "./pages/admin/AdminUserDetail";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminManageProducts from "./pages/admin/AdminManageProducts";
import AdminManageUsers from "./pages/admin/AdminManageUsers";
import AdminViewOrders from "./pages/admin/AdminViewOrders";
import AdminViewRevenue from "./pages/admin/AdminViewRevenue";
import AdminAddProduct from "./pages/admin/AdminAddProduct";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminAcknowledgements from "./pages/admin/AdminAcknowledgements";

export default function App() {
  const toast = useToast();

  useEffect(() => {
    const onSlow = () =>
      toast.info("Waking up the server… the first request can take up to a minute on the free hosting tier.");
    window.addEventListener("api:slow", onSlow);
    return () => window.removeEventListener("api:slow", onSlow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetails />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/sell-product" element={<SellProduct />} />
          <Route path="/track-order" element={<TrackOrder />} />
          <Route path="/cart" element={<Cart />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>

          <Route element={<AdminGuestRoute />}>
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/register" element={<AdminRegister />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/payment/:orderId" element={<Payment />} />
            <Route path="/payment/:orderId/acknowledgement" element={<PaymentAcknowledgement />} />
          </Route>

          <Route element={<BuyerRoute />}>
            <Route path="/dashboard" element={<BuyerLayout />}>
              <Route index element={<BuyerOverview />} />
              <Route path="orders" element={<BuyerOrders />} />
              <Route path="wishlist" element={<BuyerWishlist />} />
              <Route path="acknowledgements" element={<Acknowledgements />} />
              <Route path="profile" element={<ProfileSettings />} />
            </Route>
          </Route>

          <Route element={<SellerRoute />}>
            <Route path="/seller" element={<SellerLayout />}>
              <Route index element={<SellerOverview />} />
              <Route path="listings" element={<SellerListings />} />
              <Route path="orders" element={<SellerOrders />} />
              <Route path="acknowledgements" element={<Acknowledgements />} />
              <Route path="profile" element={<ProfileSettings />} />
            </Route>
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="products" element={<AdminManageProducts />} />
              <Route path="users" element={<AdminManageUsers />} />
              <Route path="users/:id" element={<AdminUserDetail />} />
              <Route path="orders" element={<AdminViewOrders />} />
              <Route path="revenue" element={<AdminViewRevenue />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="acknowledgements" element={<AdminAcknowledgements />} />
              <Route path="add-product" element={<AdminAddProduct />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <AdminFloatingBack />
      <ChatBot />
    </>
  );
}
