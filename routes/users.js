const express = require('express');
const User = require('../models/User');
const Product = require('../models/Product');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Get user's purchased products
router.get('/purchased-products', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate('purchasedProducts.product');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      purchasedProducts: user.purchasedProducts
    });
  } catch (error) {
    console.error('Get purchased products error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Download product
router.get('/download/:productId', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const product = await Product.findById(req.params.productId);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check if user has purchased this product
    const purchasedProduct = user.purchasedProducts.find(
      p => p.product.toString() === req.params.productId
    );

    if (!purchasedProduct) {
      return res.status(403).json({ message: 'You have not purchased this product' });
    }

    // Increment download count
    purchasedProduct.downloadCount += 1;
    await user.save();

    // Increment product download count
    product.downloads += 1;
    await product.save();

    // In a real application, you would serve the actual file
    // For demo purposes, we'll return the download URL
    res.json({
      message: 'Download started',
      downloadUrl: product.downloadUrl,
      downloadCount: purchasedProduct.downloadCount
    });
  } catch (error) {
    console.error('Download product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all users (Admin only)
router.get('/', adminAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.role) {
      filter.role = req.query.role;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(filter);

    res.json({
      users,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update user role (Admin only)
router.put('/:id/role', adminAuth, async (req, res) => {
  try {
    const { role } = req.body;
    
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.role = role;
    await user.save();

    res.json({
      message: 'User role updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Toggle user active status (Admin only)
router.put('/:id/toggle-active', adminAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isActive: user.isActive
      }
    });
  } catch (error) {
    console.error('Toggle user active error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get dashboard stats (Admin only)
router.get('/dashboard/stats', adminAuth, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalProducts = await Product.countDocuments();
    const activeProducts = await Product.countDocuments({ isActive: true });
    const totalDownloads = await Product.aggregate([
      { $group: { _id: null, total: { $sum: '$downloads' } } }
    ]);

    const recentUsers = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(5);

    const popularProducts = await Product.find({ isActive: true })
      .sort({ downloads: -1 })
      .limit(5);

    res.json({
      stats: {
        totalUsers,
        totalProducts,
        activeProducts,
        totalDownloads: totalDownloads[0]?.total || 0
      },
      recentUsers,
      popularProducts
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
