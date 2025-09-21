const express = require('express');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Create order
router.post('/', auth, async (req, res) => {
  try {
    const { items, billingAddress, paymentMethod } = req.body;

    // Calculate total amount
    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(404).json({ message: `Product ${item.productId} not found` });
      }

      const orderItem = {
        product: product._id,
        name: product.name,
        price: product.price,
        quantity: item.quantity || 1
      };

      orderItems.push(orderItem);
      totalAmount += product.price * (item.quantity || 1);
    }

    const order = new Order({
      user: req.userId,
      items: orderItems,
      totalAmount,
      billingAddress,
      paymentMethod,
      paymentStatus: 'completed', // For demo purposes, set as completed
      status: 'completed'
    });

    await order.save();

    // Add products to user's purchased products
    const user = await User.findById(req.userId);
    for (const item of orderItems) {
      const existingPurchase = user.purchasedProducts.find(
        p => p.product.toString() === item.product.toString()
      );

      if (!existingPurchase) {
        user.purchasedProducts.push({
          product: item.product,
          purchaseDate: new Date()
        });
      }
    }

    await user.save();

    // Generate invoice
    const invoiceUrl = await generateInvoice(order);
    order.invoiceUrl = invoiceUrl;
    await order.save();

    await order.populate(['items.product', 'user']);

    res.status(201).json({
      message: 'Order created successfully',
      order
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get user orders
router.get('/my-orders', auth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const orders = await Order.find({ user: req.userId })
      .populate('items.product')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Order.countDocuments({ user: req.userId });

    res.json({
      orders,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get user orders error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all orders (Admin only)
router.get('/', adminAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.paymentStatus) {
      filter.paymentStatus = req.query.paymentStatus;
    }

    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .populate('items.product', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Order.countDocuments(filter);

    res.json({
      orders,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get single order
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email')
      .populate('items.product');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Check if user owns this order or is admin
    if (order.user._id.toString() !== req.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(order);
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Download invoice
router.get('/:id/invoice', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email')
      .populate('items.product');

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Check if user owns this order or is admin
    if (order.user._id.toString() !== req.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (order.invoiceUrl) {
      const invoicePath = path.join(__dirname, '..', order.invoiceUrl);
      if (fs.existsSync(invoicePath)) {
        return res.download(invoicePath, `invoice-${order.orderNumber}.pdf`);
      }
    }

    // If file not found (e.g., serverless), stream a freshly generated PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${order.orderNumber}.pdf"`);
    const doc = await generateInvoiceStream(order);
    doc.pipe(res);
    doc.end();
  } catch (error) {
    console.error('Download invoice error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Generate invoice function
async function generateInvoice(order) {
  return new Promise(async (resolve, reject) => {
    try {
      await order.populate(['user', 'items.product']);

      const doc = new PDFDocument();
      const invoiceDir = path.join(__dirname, '..', 'invoices');
      
      // Create invoices directory if it doesn't exist
      if (!fs.existsSync(invoiceDir)) {
        fs.mkdirSync(invoiceDir, { recursive: true });
      }

      const filename = `invoice-${order.orderNumber}.pdf`;
      const filepath = path.join(invoiceDir, filename);
      
      doc.pipe(fs.createWriteStream(filepath));

      // Header
      doc.fontSize(20).text('WP Themes', 50, 50);
      doc.fontSize(16).text('Invoice', 50, 80);
      
      // Order details
      doc.fontSize(12)
         .text(`Order Number: ${order.orderNumber}`, 50, 120)
         .text(`Date: ${order.createdAt.toDateString()}`, 50, 140)
         .text(`Status: ${order.status}`, 50, 160);

      // Customer details
      doc.text('Bill To:', 50, 200)
         .text(order.billingAddress.name, 50, 220)
         .text(order.billingAddress.email, 50, 240)
         .text(order.billingAddress.address, 50, 260)
         .text(`${order.billingAddress.city}, ${order.billingAddress.state} ${order.billingAddress.zipCode}`, 50, 280)
         .text(order.billingAddress.country, 50, 300);

      // Items table
      let yPosition = 350;
      doc.text('Items:', 50, yPosition);
      yPosition += 20;

      doc.text('Product', 50, yPosition)
         .text('Price', 300, yPosition)
         .text('Qty', 400, yPosition)
         .text('Total', 450, yPosition);

      yPosition += 20;
      doc.moveTo(50, yPosition).lineTo(500, yPosition).stroke();
      yPosition += 10;

      order.items.forEach(item => {
        doc.text(item.name, 50, yPosition)
           .text(`$${item.price.toFixed(2)}`, 300, yPosition)
           .text(item.quantity.toString(), 400, yPosition)
           .text(`$${(item.price * item.quantity).toFixed(2)}`, 450, yPosition);
        yPosition += 20;
      });

      // Total
      yPosition += 20;
      doc.moveTo(50, yPosition).lineTo(500, yPosition).stroke();
      yPosition += 20;
      doc.fontSize(14).text(`Total: $${order.totalAmount.toFixed(2)}`, 400, yPosition);

      // Footer
      doc.fontSize(10).text('Thank you for your purchase!', 50, yPosition + 50);

      doc.end();

      doc.on('end', () => {
        resolve(`/invoices/${filename}`);
      });

      doc.on('error', (err) => {
        reject(err);
      });
    } catch (error) {
      reject(error);
    }
  });
}

// Generate invoice and return a PDFDocument stream (without saving to disk)
async function generateInvoiceStream(order) {
  await order.populate(['user', 'items.product']);
  const doc = new PDFDocument();

  // Header
  doc.fontSize(20).text('WP Themes', 50, 50);
  doc.fontSize(16).text('Invoice', 50, 80);

  // Order details
  doc.fontSize(12)
     .text(`Order Number: ${order.orderNumber}`, 50, 120)
     .text(`Date: ${order.createdAt.toDateString()}`, 50, 140)
     .text(`Status: ${order.status}`, 50, 160);

  // Customer details
  doc.text('Bill To:', 50, 200)
     .text(order.billingAddress.name, 50, 220)
     .text(order.billingAddress.email, 50, 240)
     .text(order.billingAddress.address, 50, 260)
     .text(`${order.billingAddress.city}, ${order.billingAddress.state} ${order.billingAddress.zipCode}`, 50, 280)
     .text(order.billingAddress.country, 50, 300);

  // Items table
  let yPosition = 350;
  doc.text('Items:', 50, yPosition);
  yPosition += 20;

  doc.text('Product', 50, yPosition)
     .text('Price', 300, yPosition)
     .text('Qty', 400, yPosition)
     .text('Total', 450, yPosition);

  yPosition += 20;
  doc.moveTo(50, yPosition).lineTo(500, yPosition).stroke();
  yPosition += 10;

  order.items.forEach(item => {
    doc.text(item.name, 50, yPosition)
       .text(`$${item.price.toFixed(2)}`, 300, yPosition)
       .text(item.quantity.toString(), 400, yPosition)
       .text(`$${(item.price * item.quantity).toFixed(2)}`, 450, yPosition);
    yPosition += 20;
  });

  // Total
  yPosition += 20;
  doc.moveTo(50, yPosition).lineTo(500, yPosition).stroke();
  yPosition += 20;
  doc.fontSize(14).text(`Total: $${order.totalAmount.toFixed(2)}`, 400, yPosition);

  // Footer
  doc.fontSize(10).text('Thank you for your purchase!', 50, yPosition + 50);

  return doc;
}

module.exports = router;
