const express = require('express');
const {
  initiatePayment,
  simulateGatewayCallback,
  verifyPayment,
  failPayment,
  getPaymentForOrder,
  getMyPayments,
  getAllPayments,
  refundPayment,
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/initiate', initiatePayment);
router.post('/verify', verifyPayment);
router.get('/my', getMyPayments);
router.get('/order/:orderId', getPaymentForOrder);
router.get('/', authorize('admin'), getAllPayments);

router.post('/:id/gateway-callback', simulateGatewayCallback);
router.put('/:id/fail', failPayment);
router.post('/:id/refund', authorize('admin'), refundPayment);

module.exports = router;
