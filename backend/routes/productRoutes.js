const express = require('express');
const {
  createProduct, getProducts, getProductById, updateProduct, deleteProduct, getMyListings,
  getProductMeta,
} = require('../controllers/productController');
const { addReview, getProductReviews } = require('../controllers/reviewController');
const { protect, authorize } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getProducts);
router.get('/meta', getProductMeta);
router.get('/seller/my-listings', protect, authorize('seller', 'admin'), getMyListings);
router.get('/:id', getProductById);

router.post('/', protect, authorize('seller', 'admin'), upload.array('images', 5), createProduct);
router.put('/:id', protect, authorize('seller', 'admin'), updateProduct);
router.delete('/:id', protect, authorize('seller', 'admin'), deleteProduct);

router.post('/:productId/reviews', protect, addReview);
router.get('/:productId/reviews', getProductReviews);

module.exports = router;
