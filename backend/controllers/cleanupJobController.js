
import asyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import CleanupJob from '../models/CleanupJob.js';


// 1. Get all failed cleanup jobs

export const getFailedCleanupJobs = asyncHandler(
  async (req, res) => {

    const failedJobs = await CleanupJob.find({
      status: 'FAILED',
    })
      .sort({ updatedAt: -1 })
      .select('-lockToken -lockedUntil')
      .lean();

    res.status(200).json({
      success: true,
      count: failedJobs.length,
      data: failedJobs,
    });

  }
);



// Get total number of failed cleanup jobs

export const getFailedCleanupJobCount = asyncHandler(
  async (req, res) => {

    const count = await CleanupJob.countDocuments({
      status: 'FAILED',
    });

    res.status(200).json({
      success: true,
      count,
    });

  }
);


// 2. Manually retry a failed cleanup job


//The ID in this endpoint is the CleanupJob ID, not the Course ID.
export const retryCleanupJob = asyncHandler(
  async (req, res) => {

    const jobId = req.params.id;

    // Validate cleanup job ID
    if (!mongoose.isValidObjectId(jobId)) {

      res.status(400);
      throw new Error('Invalid cleanup job ID');

    }


    // Admin must confirm that the issue was investigated

    if (req.body?.issueResolved !== true) {

      res.status(400);
      throw new Error(
        'Confirm that the underlying issue has been investigated and resolved'
      );

    }


    // Atomically move FAILED job back to PENDING

    const job = await CleanupJob.findOneAndUpdate(
      {
        _id: jobId,
        status: 'FAILED',
      },
      {
        $set: {
          status: 'PENDING',
          retryCount: 0,
          nextRetryAt: new Date(),
          lockedUntil: null,
          lockToken: null,
          completedAt: null,
        },

        $inc: {
          manualRetryCount: 1,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );


    if (!job) {

      const existingJob = await CleanupJob.findById(jobId);

      if (!existingJob) {

        res.status(404);
        throw new Error('Cleanup job not found');

      }

      res.status(409);
      throw new Error(
        'Only FAILED cleanup jobs can be retried'
      );

    }


    console.log(
      `Manual cleanup retry scheduled for job ${job._id}`,
      {
        adminId: req.user?._id,
        courseId: job.courseId,
        manualRetryCount: job.manualRetryCount,
      }
    );


    res.status(202).json({
      success: true,
      message: 'Cleanup retry scheduled successfully',
      data: {
        jobId: job._id,
        courseId: job.courseId,
        courseTitle: job.courseTitle,
        status: job.status,
        retryCount: job.retryCount,
        manualRetryCount: job.manualRetryCount,
      },
    });

  }
);
