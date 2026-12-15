
import mongoose from 'mongoose';

const cleanupJobSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
    },

    // NEW: Store deleted course title
    courseTitle: {
      type: String,
      default: null,
    },

    s3Prefix: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: [
        'PENDING',
        'PROCESSING',
        'COMPLETED',
        'FAILED',
      ],
      default: 'PENDING',
    },

    retryCount: {
      type: Number,
      default: 0,
    },

    // NEW: Track manual retries
    manualRetryCount: {
      type: Number,
      default: 0,
    },

    nextRetryAt: {
      type: Date,
      default: Date.now,
    },

    lockedUntil: {
      type: Date,
      default: null,
    },

    lockToken: {
      type: String,
      default: null,
    },

    lastError: {
      type: String,
      default: null,
    },

    // NEW: Store error code
    errorCode: {
      type: String,
      default: null,
    },

    // NEW: Store error classification
    errorType: {
      type: String,
      enum: [
        'TEMPORARY',
        'PERMANENT',
        'UNKNOWN',
      ],
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);


// Index for pending jobs

cleanupJobSchema.index({
  status: 1,
  nextRetryAt: 1,
});


// Index for expired processing locks

cleanupJobSchema.index({
  status: 1,
  lockedUntil: 1,
});


// Automatically delete completed jobs after 30 days

cleanupJobSchema.index(
  { completedAt: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60,
    partialFilterExpression: {
      status: 'COMPLETED',
    },
  }
);


// Create model after defining all indexes

const CleanupJob = mongoose.model(
  'CleanupJob',
  cleanupJobSchema
);

export default CleanupJob;
