const express = require('express');
const multer = require('multer');
const path = require('path');
const Product = require('../models/Product');
const { auth, adminAuth } = require('../middleware/auth');
const cloudinary = require('cloudinary').v2;
const fs = require('fs');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|zip|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

// Configure Cloudinary if env vars present
let cloudinaryEnabled = false;
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  cloudinaryEnabled = true;
}

async function uploadToCloudinary(localPath, folder, resource_type = 'image') {
  const res = await cloudinary.uploader.upload(localPath, {
    folder,
    resource_type,
    use_filename: true,
    unique_filename: false,
    overwrite: true,
  });
  return res.secure_url;
}

// Get all products with pagination and filtering
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;
    
    const filter = { isActive: true };
    
    // Category filter
    if (req.query.category) {
      filter.category = req.query.category;
    }
    
    // Search filter
    if (req.query.search) {
      filter.$text = { $search: req.query.search };
    }
    
    // Price range filter
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) filter.price.$gte = parseFloat(req.query.minPrice);
      if (req.query.maxPrice) filter.price.$lte = parseFloat(req.query.maxPrice);
    }
    
    // Sort options
    let sort = { createdAt: -1 };
    if (req.query.sort === 'price-low') sort = { price: 1 };
    if (req.query.sort === 'price-high') sort = { price: -1 };
    if (req.query.sort === 'popular') sort = { downloads: -1 };
    if (req.query.sort === 'rating') sort = { 'rating.average': -1 };

    const products = await Product.find(filter)
      .populate('createdBy', 'name')
      .sort(sort)
      .skip(skip)
      .limit(limit);

    const total = await Product.countDocuments(filter);

    res.json({
      products,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('createdBy', 'name')
      .populate('reviews.user', 'name');

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json(product);
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create product (Admin only)
router.post('/', adminAuth, upload.fields([
  { name: 'images', maxCount: 5 },
  { name: 'downloadFile', maxCount: 1 }
]), async (req, res) => {
  try {
    const {
      name,
      description,
      shortDescription,
      price,
      originalPrice,
      category,
      tags,
      demoUrl,
      version,
      compatibility,
      features
    } = req.body;

    // Process uploaded images
    let images = [];
    if (req.files.images) {
      for (const file of req.files.images) {
        let url = `/uploads/${file.filename}`;
        if (cloudinaryEnabled) {
          try {
            url = await uploadToCloudinary(file.path, 'wp-themes/images', 'image');
            fs.existsSync(file.path) && fs.unlinkSync(file.path);
          } catch (e) {
            console.error('Cloudinary image upload failed, using local URL', e);
          }
        }
        images.push({ url, alt: name });
      }
    }

    // Process download file (ZIP or PDF)
    let downloadUrl = '';
    if (req.files.downloadFile?.[0]) {
      const file = req.files.downloadFile[0];
      downloadUrl = `/uploads/${file.filename}`;
      if (cloudinaryEnabled) {
        try {
          downloadUrl = await uploadToCloudinary(file.path, 'wp-themes/files', 'raw');
          fs.existsSync(file.path) && fs.unlinkSync(file.path);
        } catch (e) {
          console.error('Cloudinary file upload failed, using local URL', e);
        }
      }
    }

    const product = new Product({
      name,
      description,
      shortDescription,
      price: parseFloat(price),
      originalPrice: originalPrice ? parseFloat(originalPrice) : undefined,
      category,
      tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
      images,
      demoUrl,
      downloadUrl,
      version,
      compatibility,
      features: features ? features.split(',').map(feature => feature.trim()) : [],
      createdBy: req.userId
    });

    await product.save();

    res.status(201).json({
      message: 'Product created successfully',
      product
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Update product (Admin only)
router.put('/:id', adminAuth, upload.fields([
  { name: 'images', maxCount: 5 },
  { name: 'downloadFile', maxCount: 1 }
]), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const {
      name,
      description,
      shortDescription,
      price,
      originalPrice,
      category,
      tags,
      demoUrl,
      version,
      compatibility,
      features,
      isActive,
      isFeatured
    } = req.body;

    // Update fields
    if (name) product.name = name;
    if (description) product.description = description;
    if (shortDescription) product.shortDescription = shortDescription;
    if (price) product.price = parseFloat(price);
    if (originalPrice) product.originalPrice = parseFloat(originalPrice);
    if (category) product.category = category;
    if (tags) product.tags = tags.split(',').map(tag => tag.trim());
    if (demoUrl) product.demoUrl = demoUrl;
    if (version) product.version = version;
    if (compatibility) product.compatibility = compatibility;
    if (features) product.features = features.split(',').map(feature => feature.trim());
    if (isActive !== undefined) product.isActive = isActive === 'true';
    if (isFeatured !== undefined) product.isFeatured = isFeatured === 'true';

    // Update images if provided
    if (req.files.images) {
      const newImages = [];
      for (const file of req.files.images) {
        let url = `/uploads/${file.filename}`;
        if (cloudinaryEnabled) {
          try {
            url = await uploadToCloudinary(file.path, 'wp-themes/images', 'image');
            fs.existsSync(file.path) && fs.unlinkSync(file.path);
          } catch (e) {
            console.error('Cloudinary image upload failed, using local URL', e);
          }
        }
        newImages.push({ url, alt: name || product.name });
      }
      product.images = [...product.images, ...newImages];
    }

    // Update download file if provided
    if (req.files.downloadFile?.[0]) {
      const file = req.files.downloadFile[0];
      let url = `/uploads/${file.filename}`;
      if (cloudinaryEnabled) {
        try {
          url = await uploadToCloudinary(file.path, 'wp-themes/files', 'raw');
          fs.existsSync(file.path) && fs.unlinkSync(file.path);
        } catch (e) {
          console.error('Cloudinary file upload failed, using local URL', e);
        }
      }
      product.downloadUrl = url;
    }

    await product.save();

    res.json({
      message: 'Product updated successfully',
      product
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete product (Admin only)
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await Product.findByIdAndDelete(req.params.id);

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add review
router.post('/:id/reviews', auth, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Check if user already reviewed this product
    const existingReview = product.reviews.find(
      review => review.user.toString() === req.userId
    );

    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this product' });
    }

    const review = {
      user: req.userId,
      rating: parseInt(rating),
      comment
    };

    product.reviews.push(review);

    // Update average rating
    const totalRating = product.reviews.reduce((sum, review) => sum + review.rating, 0);
    product.rating.average = totalRating / product.reviews.length;
    product.rating.count = product.reviews.length;

    await product.save();

    res.status(201).json({
      message: 'Review added successfully',
      review
    });
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
