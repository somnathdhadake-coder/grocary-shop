const dotenv = require('dotenv');
dotenv.config();
const connectDB = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');

const daysFromNow = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const run = async () => {
  await connectDB();

  await User.deleteMany();
  await Product.deleteMany();

  await User.create({
    name: 'Admin', email: 'admin@freshcart.com', password: 'admin123', role: 'admin',
  });
  const seller = await User.create({
    name: 'Rahul Grocers', email: 'seller@freshcart.com', password: 'seller123', role: 'seller',
    sellerProfile: { shopName: 'Rahul Fresh Mart', verifiedSeller: true },
  });
  const seller2 = await User.create({
    name: 'Green Valley Farms', email: 'farms@freshcart.com', password: 'seller123', role: 'seller',
    sellerProfile: { shopName: 'Green Valley Farms', verifiedSeller: true },
  });
  await User.create({
    name: 'Priya Buyer', email: 'buyer@freshcart.com', password: 'buyer123', role: 'buyer',
  });

  await Product.create([
    {
      title: 'Fresh Tomatoes', brand: 'Green Valley', description: 'Farm-picked desi tomatoes, sorted and washed.',
      category: 'Fruits & Vegetables', unit: 'kg', packSize: 1, storage: 'Refrigerated',
      isOrganic: true, expiryDate: daysFromNow(6), price: 32, mrp: 45, stock: 80,
      seller: seller2._id, images: [], tags: ['vegetables', 'fresh', 'tomato'],
    },
    {
      title: 'Toned Milk Pouch', brand: 'Amul', description: 'Pasteurised toned milk, 3% fat.',
      category: 'Dairy & Eggs', unit: 'ml', packSize: 500, storage: 'Refrigerated',
      expiryDate: daysFromNow(3), price: 27, mrp: 28, stock: 120, fssaiLicense: '10012031000123',
      seller: seller._id, images: [], tags: ['milk', 'dairy'],
    },
    {
      title: 'Sona Masoori Rice', brand: 'India Gate', description: 'Premium aged sona masoori rice, ideal for daily meals.',
      category: 'Staples & Grains', unit: 'kg', packSize: 5, storage: 'Ambient',
      expiryDate: daysFromNow(300), price: 410, mrp: 480, stock: 40,
      seller: seller._id, images: [], tags: ['rice', 'staples'],
    },
    {
      title: 'Cold Pressed Groundnut Oil', brand: 'Anveshan', description: 'Wood-pressed groundnut oil in a glass bottle.',
      category: 'Oils & Ghee', unit: 'litre', packSize: 1, storage: 'Ambient',
      isOrganic: true, expiryDate: daysFromNow(180), price: 399, mrp: 450, stock: 25,
      seller: seller2._id, images: [], tags: ['oil', 'cooking'],
    },
    {
      title: 'Brown Bread', brand: 'Britannia', description: 'Whole wheat brown bread, baked fresh this morning.',
      category: 'Bakery', unit: 'pack', packSize: 1, storage: 'Ambient',
      expiryDate: daysFromNow(4), price: 45, mrp: 50, stock: 30,
      seller: seller._id, images: [], tags: ['bread', 'bakery'],
    },
    {
      title: 'Farm Eggs', brand: 'Green Valley', description: 'Free-range brown eggs from local farms.',
      category: 'Dairy & Eggs', unit: 'dozen', packSize: 1, storage: 'Refrigerated',
      isVegetarian: false, expiryDate: daysFromNow(14), price: 89, mrp: 99, stock: 60,
      seller: seller2._id, images: [], tags: ['eggs', 'protein'],
    },
  ]);

  console.log('Seed data inserted successfully');
  console.log('Admin  : admin@freshcart.com / admin123');
  console.log('Seller : seller@freshcart.com / seller123');
  console.log('Buyer  : buyer@freshcart.com / buyer123');
  process.exit();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
