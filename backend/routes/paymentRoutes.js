import express from 'express';

import {
  createOrder,
  createCartOrder,
  verifyPayment,
  getPaymentHistory,
  getAllPayments,
  getRevenueStats,
} from '../controllers/paymentController.js';

import {
  protect,
  authorize,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Single course — Buy Now
router.post(
  '/create-order',
  protect,
  authorize('student', 'admin'),
  createOrder
);

// Multiple courses — Cart Checkout
router.post(
  '/cart/create-order',
  protect,
  authorize('student', 'admin'),
  createCartOrder
);

// Shared payment verification
router.post(
  '/verify',
  protect,
  authorize('student', 'admin'),
  verifyPayment
);

// Payment history
router.get(
  '/history',
  protect,
  getPaymentHistory
);

// Admin payments
router.get(
  '/admin/all',
  protect,
  authorize('admin'),
  getAllPayments
);

// Admin revenue
router.get(
  '/admin/revenue',
  protect,
  authorize('admin'),
  getRevenueStats
);

export default router;