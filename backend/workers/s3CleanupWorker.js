
import { randomUUID } from 'node:crypto';

import CleanupJob from '../models/CleanupJob.js';
import { deleteS3Prefix } from '../utils/s3.js';

// NEW: Import error classification helper
import { classifyError } from '../utils/classifyError.js';

const POLL_INTERVAL = 5000;   // 5 seconds
const LOCK_DURATION = 120000; // 2 minutes

// Maximum 3 automatic failures
const MAX_RETRIES = 3;

let isRunning = false;


// Claim one available cleanup job with ownership

const claimJob = async () => {

    const now = new Date();

    return CleanupJob.findOneAndUpdate(
        {
            $or: 
            [
                {
                    status: 'PENDING',
                    nextRetryAt: { $lte: now },
                },
                {
                    status: 'PROCESSING',         // prevent server crash.
                    lockedUntil: { $lte: now },
                },
            ],
        },
        {
            $set: 
            {
                status: 'PROCESSING',
                lockedUntil: new Date(Date.now() + LOCK_DURATION),
                lockToken: randomUUID(),
            },
        },
        {
            new: true,
            sort: { createdAt: 1 },
        }
    );
};


// Process a cleanup job

const processCleanupJob = async (job) => {

    const jobFilter = {
        _id: job._id,
        status: 'PROCESSING',
        lockToken: job.lockToken,
    };


    // Renew lock during long S3 operations

    const heartbeat = setInterval(async () => {

        try {
            const result = await CleanupJob.updateOne(jobFilter,
                {
                    $set: 
                    {
                        lockedUntil: new Date(Date.now() + LOCK_DURATION),
                    },
                }
            );

            // Detect lost lock ownership
            if (result.matchedCount === 0) 
            {
                console.warn(`Cleanup job ${job._id}: Lock ownership lost`);
            }

        } 
        catch (error) 
        {
            console.error('Lock renewal failed:',error.message);
        }
    }, LOCK_DURATION / 3);    //every 40 sec -> renew the lock  


    try {
        // STEP 1: Delete S3 files
        try {

            const expectedPrefix = `courses/${job.courseId}/`;

            if (job.s3Prefix !== expectedPrefix) 
            {

                const error = new Error('Course S3 prefix mismatch');

                // Recognize as permanent error
                error.name = 'CoursePrefixMismatch';

                throw error;
            }

// ---------------- TESTING ONLY -----------------------------------
            // await deleteS3Prefix(job.s3Prefix);
            // const error = new Error('Simulated S3 timeout');
            // error.name = 'TimeoutError';
            // throw error;

            await deleteS3Prefix(job.s3Prefix);

        } 
        catch (error) 
        {

            //Classify the error

            const { errorType, errorCode } = classifyError(error);
            
            const retryCount = job.retryCount + 1;

            //Permanent error OR maximum failures
            const hasFailed = errorType === 'PERMANENT' || retryCount >= MAX_RETRIES;


            // ---Exponential backoff with jitter---
            //1,000 jobs fail at the same time.
            //Without jitter, they may all become eligible for retry exactly 5 seconds later.
            //With jitter, retry eligibility times are slightly different.
            const retryDelay = Math.min(5000 * 2 ** (retryCount - 1),300000) + Math.floor(Math.random() * 1000);


            const result = await CleanupJob.updateOne(
                jobFilter,
                {
                    $set: {
                        status: hasFailed ? 'FAILED' : 'PENDING',

                        retryCount,

                        // No scheduled retry for FAILED jobs
                        nextRetryAt: hasFailed ? null : new Date(Date.now() + retryDelay),

                        // Store classification details
                        errorType,
                        errorCode,

                        lastError: error.message,

                        lockedUntil: null,
                        lockToken: null,
                    },
                }
            );


            //If another worker has claimed the job, our filter will not match.
            //We stop processing instead of incorrectly reporting that we successfully scheduled a retry.
            if (result.matchedCount === 0) 
            {
                console.warn(`Cleanup job ${job._id}: Lock ownership lost`);
                return;
            }


            // Separate failed and retry logs
            if (hasFailed) 
            {
                console.error(`Cleanup job ${job._id} moved to FAILED state`,
                    {
                        courseId: job.courseId,
                        courseTitle: job.courseTitle,
                        errorType,
                        errorCode,
                        retryCount,
                        message: error.message,
                    }
                );
            } 
            else 
            {
                console.warn(`Cleanup job ${job._id} scheduled for retry`,
                    {
                        errorType,
                        errorCode,
                        retryCount,
                        retryDelay,
                    }
                );
            }
            return;
        }


        // STEP 2: Mark job as COMPLETED

        //This try section executes when the S3 deletion function finishes successfully.
        try {
            const result = await CleanupJob.updateOne(jobFilter,
                {
                    $set: {
                        status: 'COMPLETED',
                        completedAt: new Date(),

                        lockedUntil: null,
                        lockToken: null,
                        nextRetryAt: null,

                        lastError: null,

                        // Clear previous error details
                        errorType: null,
                        errorCode: null,
                    },
                }
            );


            if (result.matchedCount === 1) 
            {
                console.log(`Cleanup job ${job._id} completed`);
            } 
            else 
            {
                console.warn(`Cleanup job ${job._id}: Lock ownership lost`);
            }

        } 
        catch (error) 
        {
            // ----edge case--------
            // S3 deletion succeeded,
            // but MongoDB status update failed.

            console.error('S3 cleanup succeeded but status update failed:',error.message);

            // Do not increase retryCount.
            // If still PROCESSING, the job will be recovered
            // after its lock expires.
        }

    } 
    finally 
    {
         clearInterval(heartbeat);
    }
};



// Start background worker 

export const startS3CleanupWorker = () => {

    const timer = setInterval(async () => {

        if (isRunning) return;

        isRunning = true;

        try 
        {
            const job = await claimJob();

            if (job) 
            {
                await processCleanupJob(job);
            }
        } 
        catch (error) 
        {
            console.error('S3 cleanup worker error:',error.message);
        } 
        finally 
        {
            isRunning = false;
        }
    }, POLL_INTERVAL);

    console.log('S3 cleanup worker started');

    return () => clearInterval(timer);
};
