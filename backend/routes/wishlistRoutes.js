import express from 'express';

import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from '../controllers/wishlistController.js';

import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getWishlist);

router.put('/:courseId', addToWishlist);

router.delete('/:courseId', removeFromWishlist);

export default router;