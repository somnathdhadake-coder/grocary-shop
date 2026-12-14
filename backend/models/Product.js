const mongoose = require('mongoose');

const CATEGORIES = [
  'Fruits & Vegetables',
  'Dairy & Eggs',
  'Bakery',
  'Staples & Grains',
  'Spices & Masala',
  'Oils & Ghee',
  'Snacks & Namkeen',
  'Beverages',
  'Frozen Foods',
  'Meat & Seafood',
  'Personal Care',
  'Household & Cleaning',
  'Baby Care',
  'Other',
];

const UNITS = ['kg', 'g', 'litre', 'ml', 'piece', 'pack', 'dozen', 'bundle'];
const STORAGE_TYPES = ['Ambient', 'Refrigerated', 'Frozen'];

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    sku: { type: String, trim: true },
    description: { type: String, required: true },
    category: { type: String, required: true, enum: CATEGORIES },

    // How the item is sold: e.g. packSize 500 + unit 'g' => "500 g pack"
    unit: { type: String, enum: UNITS, default: 'kg' },
    packSize: { type: Number, default: 1, min: 0 },

    // Grocery-specific handling data
    storage: { type: String, enum: STORAGE_TYPES, default: 'Ambient', required: true },
    isOrganic: { type: Boolean, default: false },
    isVegetarian: { type: Boolean, default: true },
    manufactureDate: { type: Date },
    expiryDate: { type: Date, index: true },
    fssaiLicense: { type: String, trim: true },
    countryOfOrigin: { type: String, default: 'India' },

    mrp: { type: Number },
    price: { type: Number, required: true },

    // Images are stored directly in MongoDB as base64 data URIs (no external
    // cloud storage). `url` is a ready-to-use `data:<mime>;base64,...` string.
    images: [{ url: String, contentType: String }],
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    stock: { type: Number, default: 1, min: 0 },
    status: {
      type: String,
      enum: ['available', 'sold', 'reserved', 'removed'],
      default: 'available',
    },
    tags: [String],
    ratingAvg: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ title: 'text', brand: 'text', tags: 'text' });

// "500 g", "1 litre", "6 piece" — handy for cards, receipts and invoices.
productSchema.virtual('packLabel').get(function () {
  if (!this.packSize) return this.unit;
  return `${this.packSize} ${this.unit}`;
});

// Days remaining before expiry (null when the seller left expiry blank, e.g.
// loose vegetables). Negative means the batch has already expired.
productSchema.virtual('daysToExpiry').get(function () {
  if (!this.expiryDate) return null;
  return Math.ceil((this.expiryDate - Date.now()) / (1000 * 60 * 60 * 24));
});

productSchema.statics.CATEGORIES = CATEGORIES;
productSchema.statics.UNITS = UNITS;
productSchema.statics.STORAGE_TYPES = STORAGE_TYPES;

module.exports = mongoose.model('Product', productSchema);
