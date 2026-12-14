const asyncHandler = require('express-async-handler');
const Review = require('../models/Review');
const Product = require('../models/Product');

// @desc  Add a review to a product
// @route POST /api/products/:productId/reviews
const addReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const { productId } = req.params;

  const alreadyReviewed = await Review.findOne({ product: productId, user: req.user._id });
  if (alreadyReviewed) {
    res.status(400);
    throw new Error('You have already reviewed this product');
  }

  const review = await Review.create({
    product: productId,
    user: req.user._id,
    rating,
    comment,
  });

  const reviews = await Review.find({ product: productId });
  const avg = reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length;

  await Product.findByIdAndUpdate(productId, {
    ratingAvg: avg.toFixed(1),
    numReviews: reviews.length,
  });

  res.status(201).json({ success: true, data: review });
});

// @desc  Get reviews for a product
// @route GET /api/products/:productId/reviews
const getProductReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ product: req.params.productId }).populate('user', 'name avatar');
  res.json({ success: true, count: reviews.length, data: reviews });
});

module.exports = { addReview, getProductReviews };
