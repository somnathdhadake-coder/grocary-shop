const express = require('express');
const {
  getMyAcknowledgements,
  getAcknowledgementSummary,
  getAllAcknowledgements,
  getAcknowledgementById,
  issueForOrder,
} = require('../controllers/acknowledgementController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/my', getMyAcknowledgements);
router.get('/summary', getAcknowledgementSummary);
router.get('/', authorize('admin'), getAllAcknowledgements);
router.post('/order/:orderId/issue', authorize('seller', 'admin'), issueForOrder);
router.get('/:id', getAcknowledgementById);

module.exports = router;
