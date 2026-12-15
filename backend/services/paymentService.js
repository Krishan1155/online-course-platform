import mongoose from 'mongoose';
import crypto from 'crypto';
import Razorpay from 'razorpay';

import Course from '../models/Course.js';
import Payment from '../models/Payment.js';
import Enrollment from '../models/Enrollment.js';

import {
  createCourseEnrollments,
} from './enrollmentService.js';

export const getRazorpayInstance = () => {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const createReviewError = (message) => {
  const error = new Error(message);
  error.requiresReview = true;
  return error;
};

// ==========================================
// CREATE PAYMENT ORDER
// ==========================================

export const createPaymentOrder = async ({
  userId,
  courseIds,
  paymentType = 'single',
}) => {
  if (
    !Array.isArray(courseIds) ||
    courseIds.length === 0 ||
    courseIds.length > 100
  ) {
    throw createError('Invalid course selection');
  }

  if (
    !courseIds.every((id) =>
      mongoose.isValidObjectId(id)
    )
  ) {
    throw createError('Invalid course ID');
  }

  const uniqueCourseIds = [
    ...new Set(
      courseIds.map((id) => id.toString().toLowerCase())
    ),
  ];

  if (!['single', 'cart'].includes(paymentType)) {
    throw createError('Invalid payment type');
  }

  if (
    paymentType === 'single' &&
    uniqueCourseIds.length !== 1
  ) {
    throw createError('Select exactly one course');
  }

  // Fetch courses and existing enrollments
  const [courses, existingEnrollment] =
    await Promise.all([
      Course.find({
        _id: { $in: uniqueCourseIds },
        isPublished: true,
      })
        .select('_id title price')
        .lean(),

      Enrollment.exists({
        user: userId,
        course: { $in: uniqueCourseIds },
      }),
    ]);

  if (courses.length !== uniqueCourseIds.length) {
    throw createError(
      'One or more courses are unavailable',
      409
    );
  }

  if (existingEnrollment) {
    throw createError(
      'One or more courses already have an enrollment',
      409
    );
  }

  // Save course prices at the time of purchase
  const items = courses.map((course) => {
    if (
      !Number.isFinite(course.price) ||
      course.price < 0
    ) {
      throw createError('Invalid course price');
    }

    const amountInPaise = Math.round(
      course.price * 100
    );

    if (!Number.isSafeInteger(amountInPaise)) {
      throw createError('Invalid course price');
    }

    return {
      course: course._id,
      title: course.title,
      amountInPaise,
    };
  });

  // Calculate total on backend
  const amountInPaise = items.reduce(
    (total, item) => total + item.amountInPaise,
    0
  );

  if (!Number.isSafeInteger(amountInPaise)) {
    throw createError('Invalid order amount');
  }

  if (amountInPaise === 0) {
    throw createError(
      'Free courses do not require payment'
    );
  }

  // Create Razorpay order
  const razorpay = getRazorpayInstance();

  const order = await razorpay.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: crypto.randomUUID(),

    notes: {
      userId: userId.toString(),
      paymentType,
      courseCount: items.length.toString(),
    },
  });

  // Store payment record
  const payment = await Payment.create({
    user: userId,

    ...(paymentType === 'single' && {
      course: items[0].course,
    }),

    items,
    paymentType,
    amount: amountInPaise / 100,
    amountInPaise,
    currency: 'INR',
    razorpayOrderId: order.id,
    status: 'created',
    fulfillmentStatus: 'pending',
  });

  return {
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
    paymentId: payment._id,
    paymentType,
    courseCount: items.length,

    courseTitle:
      paymentType === 'single'
        ? items[0].title
        : `${items.length} courses`,

    items,
  };
};

// ==========================================
// GET PURCHASED COURSE IDS
// ==========================================

const getCourseIds = (payment) => {
  const ids = payment.items?.length
    ? payment.items.map((item) => item.course)
    : payment.course
      ? [payment.course]
      : [];

  return [...new Set(ids.map((id) => id.toString()))];
};

// ==========================================
// RECORD CAPTURED PAYMENT
// ==========================================

export const recordCapturedPayment = async ({
  paymentId,
  gatewayPayment,
}) => {
  const payment = await Payment.findById(paymentId);

  if (!payment) {
    throw createError('Payment record not found', 404);
  }

  const expectedAmount =
    payment.amountInPaise ??
    Math.round(payment.amount * 100);

  // Validate payment details
  if (
    !gatewayPayment?.id ||
    gatewayPayment.order_id !== payment.razorpayOrderId ||
    gatewayPayment.amount !== expectedAmount ||
    gatewayPayment.currency !== payment.currency
  ) {
    throw createError('Payment details mismatch');
  }

  if (gatewayPayment.status !== 'captured') {
    throw createError(
      'Payment has not been captured yet',
      409
    );
  }

  // Handle repeated verification
  if (payment.status === 'paid') {
    if (payment.razorpayPaymentId !== gatewayPayment.id) {
      throw createError('Payment ID mismatch', 409);
    }

    return payment;
  }

  if (payment.status !== 'created') {
    throw createError('Invalid payment status', 409);
  }

  // Record captured payment before enrollment
  const updatedPayment = await Payment.findOneAndUpdate(
    {
      _id: paymentId,
      status: 'created',
    },
    {
      $set: {
        status: 'paid',
        razorpayPaymentId: gatewayPayment.id,
        paidAt: new Date(),
        fulfillmentStatus: 'pending',
        lastFulfillmentError: null,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (updatedPayment) {
    return updatedPayment;
  }

  // Another request may have recorded the payment
  const latestPayment = await Payment.findById(paymentId);

  if (
    latestPayment?.status === 'paid' &&
    latestPayment.razorpayPaymentId === gatewayPayment.id
  ) {
    return latestPayment;
  }

  throw createError('Unable to record payment', 409);
};

// ==========================================
// FULFILL PAYMENT
// ==========================================

export const fulfillPayment = async (paymentId) => {
  const session = await mongoose.startSession();

  let result;

  try {
    await session.withTransaction(async () => {
      const payment = await Payment.findById(
        paymentId
      ).session(session);

      if (!payment || payment.status !== 'paid') {
        throw new Error('Payment has not been captured');
      }

      const courseIds = getCourseIds(payment);

      // Already completed — do not create duplicates
      if (payment.fulfillmentStatus === 'completed') {
        const enrollments = await Enrollment.find({
          user: payment.user,
          course: { $in: courseIds },
          payment: payment._id,
          status: { $in: ['active', 'completed'] },
        }).session(session);

        result = {
          payment,
          enrollments,
          enrolledCourseIds: enrollments.map(
            (enrollment) => enrollment.course
          ),
        };

        return;
      }

      if (payment.fulfillmentStatus === 'requires_review') {
        throw createReviewError(
          'Payment requires administrative review'
        );
      }

      if (courseIds.length === 0) {
        throw createReviewError(
          'No purchased courses found'
        );
      }

      // Ensure purchased courses still exist
      const courseCount = await Course.countDocuments({
        _id: { $in: courseIds },
      }).session(session);

      if (courseCount !== courseIds.length) {
        throw createReviewError(
          'One or more purchased courses were deleted'
        );
      }

      // Complete enrollment, progress and cart cleanup
      const enrollments = await createCourseEnrollments({
        userId: payment.user,
        courseIds,
        paymentId: payment._id,
        session,
      });

      // Complete fulfillment inside the same transaction
      payment.fulfillmentStatus = 'completed';
      payment.fulfilledAt = new Date();
      payment.lastFulfillmentError = null;

      await payment.save({ session });

      result = {
        payment,
        enrollments,
        enrolledCourseIds: enrollments.map(
          (enrollment) => enrollment.course
        ),
      };
    });

    return result;

  } finally {
    await session.endSession();
  }
};

// ==========================================
// RECORD FULFILLMENT FAILURE
// ==========================================

export const recordFulfillmentFailure = async (
  paymentId,
  error
) => {
  return Payment.findOneAndUpdate(
    {
      _id: paymentId,
      status: 'paid',
      fulfillmentStatus: {
        $in: ['pending', 'failed'],
      },
    },
    {
      $set: {
        fulfillmentStatus: error.requiresReview
          ? 'requires_review'
          : 'failed',

        lastFulfillmentError: String(
          error.message || 'Fulfillment failed'
        ).slice(0, 1000),
      },
    },
    { new: true }
  );
};