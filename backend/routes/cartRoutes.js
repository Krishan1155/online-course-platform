import express from 'express';

import {
  getCart,
  addToCart,
  removeFromCart,
  moveToWishlist,
  mergeCart,
} from '../controllers/cartController.js';

import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getCart);

router.post('/merge', mergeCart);

router.put('/:courseId', addToCart);

router.delete('/:courseId', removeFromCart);

router.put(
  '/:courseId/move-to-wishlist',
  moveToWishlist
);

export default router;