import { api } from "./client";

/**
 * Online payments run a real signed three-step flow, mirroring how a hosted
 * gateway (Razorpay/Stripe/PayU) actually works:
 *
 *   1. initiate()  — opens a payment attempt, gets back a gatewayOrderId
 *   2. callback()  — stands in for the hosted checkout page; the server signs
 *                    a gatewayPaymentId with a secret only it holds
 *   3. verify()    — the browser hands that signature back; the server
 *                    recomputes it and only then captures the payment
 *
 * Step 2 lets the sandbox simulate either outcome, which is what "Simulate
 * failure" on the payment screen calls.
 */

// POST /api/payments/initiate { orderId, method, instrument }
export const initiatePayment = (orderId, method, instrument) =>
  api.post("/payments/initiate", { orderId, method, instrument });

// POST /api/payments/:id/gateway-callback { outcome: 'success'|'failure', reason }
export const gatewayCallback = (paymentId, outcome = "success", reason) =>
  api.post(`/payments/${paymentId}/gateway-callback`, { outcome, reason });

// POST /api/payments/verify { gatewayOrderId, gatewayPaymentId, signature }
export const verifyPayment = (payload) => api.post("/payments/verify", payload);

// PUT /api/payments/:id/fail { reason } — buyer closed the checkout, timed out, etc.
export const failPayment = (paymentId, reason) => api.put(`/payments/${paymentId}/fail`, { reason });

// GET /api/payments/order/:orderId
export const getPaymentForOrder = (orderId) => api.get(`/payments/order/${orderId}`);

// GET /api/payments/my
export const getMyPayments = () => api.get("/payments/my");

// GET /api/payments?status= (admin)
export const getAllPayments = (status) =>
  api.get(`/payments${status ? `?status=${encodeURIComponent(status)}` : ""}`);

// POST /api/payments/:id/refund { amount, reason } (admin)
export const refundPayment = (paymentId, amount, reason) =>
  api.post(`/payments/${paymentId}/refund`, { amount, reason });

export const ONLINE_METHODS = ["UPI", "Card", "NetBanking", "Wallet"];

export const PAYMENT_METHODS = [
  { id: "UPI", label: "UPI", icon: "fa-mobile-screen", blurb: "GPay, PhonePe, Paytm, BHIM" },
  { id: "Card", label: "Credit / Debit Card", icon: "fa-credit-card", blurb: "Visa, Mastercard, RuPay, Amex" },
  { id: "NetBanking", label: "Net Banking", icon: "fa-building-columns", blurb: "All major Indian banks" },
  { id: "Wallet", label: "Wallet", icon: "fa-wallet", blurb: "Paytm, Amazon Pay, Mobikwik" },
  { id: "COD", label: "Cash on Delivery", icon: "fa-money-bill-wave", blurb: "Pay the delivery partner" },
];

export const BANKS = [
  "State Bank of India",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Punjab National Bank",
  "Bank of Baroda",
  "Kotak Mahindra Bank",
  "Canara Bank",
];

export const WALLETS = ["Paytm", "Amazon Pay", "Mobikwik", "Freecharge", "PhonePe Wallet"];

// Builds the { instrument } fragment the backend's sanitizeInstrument() reads,
// from whatever the payment form collected.
export function buildInstrument(method, form) {
  switch (method) {
    case "UPI":
      return { upiId: form.upiId?.trim() };
    case "Card":
      return {
        cardNumber: form.cardNumber?.replace(/\s/g, ""),
        cardHolder: form.cardHolder?.trim(),
        expiry: form.expiry,
        cvv: form.cvv,
      };
    case "NetBanking":
      return { bank: form.bank };
    case "Wallet":
      return { wallet: form.wallet };
    default:
      return {};
  }
}
