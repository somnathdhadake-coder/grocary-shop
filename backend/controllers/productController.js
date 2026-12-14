const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');

// @desc    Create a new product listing
// @route   POST /api/products
// @access  Private (seller)
const createProduct = asyncHandler(async (req, res) => {
  const images = (req.files || []).map((f) => ({
    url: `data:${f.mimetype};base64,${f.buffer.toString('base64')}`,
    contentType: f.mimetype,
  }));

  const product = await Product.create({
    ...req.body,
    seller: req.user._id,
    images,
  });

  res.status(201).json({ success: true, data: product });
});

// @desc    Get all products with search, filter, pagination
// @route   GET /api/products
// @access  Public
const getProducts = asyncHandler(async (req, res) => {
  const {
    keyword, category, minPrice, maxPrice, storage, organic, expiringInDays, inStock,
    sortBy = '-createdAt', page = 1, limit = 12,
  } = req.query;

  const query = { status: 'available' };

  if (keyword) query.$text = { $search: keyword };
  if (category) query.category = category;
  if (storage) query.storage = storage;
  if (organic === 'true') query.isOrganic = true;
  if (inStock === 'true') query.stock = { $gt: 0 };

  // "Expiring soon" powers the clearance / use-it-fast shelf.
  if (expiringInDays) {
    const until = new Date(Date.now() + Number(expiringInDays) * 24 * 60 * 60 * 1000);
    query.expiryDate = { $ne: null, $lte: until };
  }
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = Number(minPrice);
    if (maxPrice) query.price.$lte = Number(maxPrice);
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [products, total] = await Promise.all([
    Product.find(query)
      .populate('seller', 'name sellerProfile.shopName sellerProfile.rating')
      .sort(sortBy)
      .skip(skip)
      .limit(Number(limit)),
    Product.countDocuments(query),
  ]);

  res.json({
    success: true,
    count: products.length,
    total,
    page: Number(page),
    pages: Math.ceil(total / Number(limit)),
    data: products,
  });
});

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate(
    'seller', 'name email sellerProfile'
  );

  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  product.views += 1;
  await product.save();

  res.json({ success: true, data: product });
});

// @desc    Update product listing
// @route   PUT /api/products/:id
// @access  Private (owner seller / admin)
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to update this listing');
  }

  const { seller: _seller, _id: _id, ...safeBody } = req.body;
  Object.assign(product, safeBody);

  // Keep status and stock in sync when the seller edits the listing directly
  // (e.g. restocking a product that had sold out, or zeroing out stock).
  if (req.body.stock !== undefined) {
    const newStock = Number(req.body.stock);
    if (newStock < 0) {
      res.status(400);
      throw new Error('Stock cannot be negative');
    }
    if (newStock > 0 && product.status === 'sold') product.status = 'available';
    if (newStock === 0 && product.status === 'available') product.status = 'sold';
  }

  const updated = await product.save();
  res.json({ success: true, data: updated });
});

// @desc    Delete (soft-remove) product listing
// @route   DELETE /api/products/:id
// @access  Private (owner seller / admin)
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to delete this listing');
  }

  product.status = 'removed';
  await product.save();
  res.json({ success: true, message: 'Product listing removed' });
});

// @desc    Get products listed by logged-in seller
// @route   GET /api/products/seller/my-listings
// @access  Private (seller)
const getMyListings = asyncHandler(async (req, res) => {
  const products = await Product.find({ seller: req.user._id }).sort('-createdAt');
  res.json({ success: true, count: products.length, data: products });
});

// @desc    Categories / units / storage types used by the listing forms
// @route   GET /api/products/meta
// @access  Public
const getProductMeta = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      categories: Product.CATEGORIES,
      units: Product.UNITS,
      storageTypes: Product.STORAGE_TYPES,
    },
  });
});

module.exports = {
  createProduct, getProducts, getProductById, updateProduct, deleteProduct, getMyListings,
  getProductMeta,
};
