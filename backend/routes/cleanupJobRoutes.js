
import express from 'express';

import {
  getFailedCleanupJobs,
  retryCleanupJob,
  getFailedCleanupJobCount,
} from '../controllers/cleanupJobController.js';

import {
  protect,
  authorize,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Only authenticated admins can access cleanup jobs
router.use(protect, authorize('admin'));

// Get failed cleanup job count
router.get('/failed/count', getFailedCleanupJobCount);

// Get all failed cleanup jobs
router.get('/failed', getFailedCleanupJobs);

// Manually retry failed cleanup job
router.post('/:id/retry', retryCleanupJob);

export default router;
