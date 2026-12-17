import mongoose from 'mongoose';
import crypto from 'crypto';
import asyncHandler from 'express-async-handler';

import Course from '../models/Course.js';
import Payment from '../models/Payment.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import Cart from '../models/Cart.js';

import {
  createPaymentOrder,
  getRazorpayInstance,
  recordCapturedPayment,
  fulfillPayment,
  recordFulfillmentFailure,
} from '../services/paymentService.js';

import {
  createCourseEnrollments,
} from '../services/enrollmentService.js';

// ==========================================
// SINGLE COURSE — BUY NOW
// ==========================================

export const createOrder = asyncHandler(async (req, res) => {
  const { courseId } = req.body;

  try {
    const order = await createPaymentOrder({
      userId: req.user._id,
      courseIds: [courseId],
      paymentType: 'single',
    });

    res.json({
      success: true,
      data: order,
    });

  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }

    throw error;
  }
});

// ==========================================
// CART CHECKOUT
// ==========================================

export const createCartOrder = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const cartItems = await Cart.find({
    user: userId,
  })
    .select('course')
    .lean();

  if (cartItems.length === 0) {
    res.status(400);
    throw new Error('Your cart is empty');
  }

  if (cartItems.length > 100) {
    res.status(400);
    throw new Error('Cart limit exceeded');
  }

  const courseIds = cartItems.map(
    (item) => item.course
  );

  const courses = await Course.find({
    _id: { $in: courseIds },
    isPublished: true,
  })
    .select('_id price')
    .lean();

  if (courses.length !== courseIds.length) {
    res.status(409);
    throw new Error(
      'One or more courses are unavailable'
    );
  }

  const allFree = courses.every(
    (course) => course.price === 0
  );

  // Free-only checkout
  if (allFree) {
    const session = await mongoose.startSession();

    let enrollments;

    try {
      await session.withTransaction(async () => {
        const validCourses = await Course.countDocuments({
          _id: { $in: courseIds },
          isPublished: true,
          price: 0,
        }).session(session);

        if (validCourses !== courseIds.length) {
          res.status(409);
          throw new Error(
            'Course availability or price has changed'
          );
        }

        enrollments = await createCourseEnrollments({
          userId,
          courseIds,
          session,
        });
      });

    } finally {
      await session.endSession();
    }

    return res.json({
      success: true,
      message: 'Free enrollment successful',

      data: {
        requiresPayment: false,
        enrollments,
        enrolledCourseIds: enrollments.map(
          (enrollment) => enrollment.course
        ),
      },
    });
  }

  // Paid or mixed checkout
  try {
    const order = await createPaymentOrder({
      userId,
      courseIds,
      paymentType: 'cart',
    });

    res.json({
      success: true,

      data: {
        requiresPayment: true,
        ...order,
      },
    });

  } catch (error) {
    if (error.statusCode) {
      res.status(error.statusCode);
    }

    throw error;
  }
});

// ==========================================
// VERIFY PAYMENT
// ==========================================

export const verifyPayment = asyncHandler(async (req, res) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    paymentId,
  } = req.body;

  const userId = req.user._id;

  // Validate request
  if (
    typeof paymentId !== 'string' ||
    !mongoose.isValidObjectId(paymentId) ||
    typeof razorpay_order_id !== 'string' ||
    !razorpay_order_id ||
    typeof razorpay_payment_id !== 'string' ||
    !razorpay_payment_id ||
    typeof razorpay_signature !== 'string' ||
    !/^[a-fA-F0-9]{64}$/.test(razorpay_signature)
  ) {
    res.status(400);
    throw new Error('Invalid payment details');
  }

  // Validate payment ownership
  const payment = await Payment.findOne({
    _id: paymentId,
    user: userId,
  }).lean();

  if (!payment) {
    res.status(404);
    throw new Error('Payment record not found');
  }

  if (payment.razorpayOrderId !== razorpay_order_id) {
    res.status(400);
    throw new Error('Order ID mismatch');
  }

  // Verify Razorpay signature
  const expectedSignature = crypto
    .createHmac(
      'sha256',
      process.env.RAZORPAY_KEY_SECRET
    )
    .update(
      `${payment.razorpayOrderId}|${razorpay_payment_id}`
    )
    .digest();

  const receivedSignature = Buffer.from(
    razorpay_signature,
    'hex'
  );

  if (
    !crypto.timingSafeEqual(
      expectedSignature,
      receivedSignature
    )
  ) {
    res.status(400);
    throw new Error('Invalid payment signature');
  }

  // Check existing payment status
  if (payment.status === 'paid') {
    if (
      payment.razorpayPaymentId !== razorpay_payment_id
    ) {
      res.status(409);
      throw new Error('Payment ID mismatch');
    }

    // Old payment records need reconciliation
    if (!payment.fulfillmentStatus) {
      return res.status(202).json({
        success: false,
        paymentReceived: true,
        message: 'Historical payment requires review',

        data: {
          paymentId,
          status: 'paid',
          fulfillmentStatus: 'requires_review',
        },
      });
    }

  } else if (payment.status !== 'created') {
    res.status(409);
    throw new Error('Invalid payment status');
  }

  // Fetch Razorpay payment only when not already recorded
  if (payment.status === 'created') {
    try {
      const razorpay = getRazorpayInstance();

      const gatewayPayment =
        await razorpay.payments.fetch(
          razorpay_payment_id
        );

      if (gatewayPayment.id !== razorpay_payment_id) {
        res.status(400);
        throw new Error('Payment ID mismatch');
      }

      // Service validates amount, currency and capture status
      await recordCapturedPayment({
        paymentId,
        gatewayPayment,
      });

    } catch (error) {
      if (error.statusCode) {
        res.status(error.statusCode);
      }

      throw error;
    }
  }

  // Complete enrollment
  let result;

  try {
    result = await fulfillPayment(paymentId);

  } catch (error) {
    console.error(
      'Payment fulfillment failed:',
      paymentId,
      error.message
    );

    let latestPayment;

    try {
      await recordFulfillmentFailure(
        paymentId,
        error
      );

      latestPayment = await Payment.findById(
        paymentId
      ).lean();

    } catch (databaseError) {
      console.error(
        'Unable to record fulfillment failure:',
        databaseError.message
      );

      // Payment was recorded before fulfillment started
      return res.status(202).json({
        success: false,
        paymentReceived: true,

        message:
          'Payment received. Enrollment could not be confirmed. Do not pay again.',

        data: {
          paymentId,
          fulfillmentStatus: 'pending',
        },
      });
    }

    if (!latestPayment || latestPayment.status !== 'paid') {
      res.status(409);
      throw new Error('Payment status has changed');
    }

    // Another request may have completed enrollment
    if (
      latestPayment.fulfillmentStatus === 'completed'
    ) {
      result = await fulfillPayment(paymentId);

    } else {
      const requiresReview =
        latestPayment.fulfillmentStatus ===
        'requires_review';

      return res.status(202).json({
        success: false,
        paymentReceived: true,

        message: requiresReview
          ? 'Payment received. Administrative review required.'
          : 'Payment received. Enrollment is pending.',

        data: {
          paymentId,
          status: latestPayment.status,
          fulfillmentStatus:
            latestPayment.fulfillmentStatus,
        },
      });
    }
  }

  // Successful payment and enrollment
  res.json({
    success: true,
    paymentReceived: true,

    message:
      'Payment verified and enrollment successful',

    data: {
      payment: result.payment,
      enrollments: result.enrollments,

      // Backward compatibility with Buy Now
      enrollment: result.enrollments[0] || null,

      enrolledCourseIds:
        result.enrolledCourseIds,

      fulfillmentStatus: 'completed',
    },
  });
});

// ==========================================
// STUDENT PAYMENT HISTORY
// ==========================================

export const getPaymentHistory = asyncHandler(async (req, res) => {
  const payments = await Payment.find({
    user: req.user._id,
  })
    .select('-lastFulfillmentError -razorpaySignature')
    .populate('course', 'title thumbnail')
    .populate('items.course', 'title thumbnail')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    data: payments,
  });
});

// ==========================================
// ADMIN — GET PAYMENTS WITH PAGINATION
// ==========================================

export const getAllPayments = asyncHandler(
  async (req, res) => {

    const {
      page = '1',
      limit = '10',
      period = '',
      search = '',
      status = '',
      type = '',
    } = req.query;

    // Validate query parameters

    if (
      ![page, limit, period, search, status, type]
        .every((value) => typeof value === 'string') ||
      !/^[1-9]\d{0,8}$/.test(page) ||
      !['10', '25', '50'].includes(limit) ||
      search.length > 100 ||
      !['', 'Cart', 'Single'].includes(type) ||
      ![
        '',
        'completed',
        'pending',
        'failed',
        'requires_review',
      ].includes(status)
    ) {
      res.status(400);
      throw new Error('Invalid payment filters');
    }

    const pageNumber = Number(page);
    const pageSize = Number(limit);

    // Only successful payments

    const filter = {
      status: 'paid',
    };


    // ==========================================
    // YEAR, MONTH AND DATE FILTER
    // ==========================================

    if (period) {

      if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(period)) {
        res.status(400);
        throw new Error('Invalid date format');
      }

      const [year, month = 1, day = 1] =
        period.split('-').map(Number);

      const start = new Date(
        Date.UTC(year, month - 1, day)
      );

      if (
        year < 1000 ||
        start.getUTCFullYear() !== year ||
        start.getUTCMonth() !== month - 1 ||
        start.getUTCDate() !== day
      ) {
        res.status(400);
        throw new Error('Invalid date');
      }

      const end = new Date(start);

      // Year selected

      if (period.length === 4) {
        end.setUTCFullYear(year + 1);
      }

      // Month selected

      else if (period.length === 7) {
        end.setUTCMonth(month);
      }

      // Particular date selected

      else {
        end.setUTCDate(day + 1);
      }

      // Indian timezone UTC + 5:30

      const IST_OFFSET = 330 * 60 * 1000;

      const dateRange = {
        $gte: new Date(start.getTime() - IST_OFFSET),
        $lt: new Date(end.getTime() - IST_OFFSET),
      };

      // Support old payment records

      filter.$or = [
        {
          paidAt: dateRange,
        },
        {
          paidAt: null,
          createdAt: dateRange,
        },
      ];
    }


    // ==========================================
    // ENROLLMENT STATUS FILTER
    // ==========================================

    if (status) {
      filter.fulfillmentStatus = status;
    }


    // ==========================================
    // PURCHASE TYPE FILTER
    // ==========================================

    if (type) {

      const cartConditions = [
        {
          paymentType: 'cart',
        },
        {
          'items.1': { $exists: true },
        },
      ];

      filter.$and = [
        type === 'Cart'
          ? { $or: cartConditions }
          : { $nor: cartConditions },
      ];
    }


    // ==========================================
    // SEARCH STUDENT NAME OR EMAIL
    // ==========================================

    if (search.trim()) {

      const safeSearch = search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      const userIds = await User.distinct('_id', {
        $or: [
          {
            name: {
              $regex: safeSearch,
              $options: 'i',
            },
          },
          {
            email: {
              $regex: safeSearch,
              $options: 'i',
            },
          },
        ],
      });

      filter.user = {
        $in: userIds,
      };
    }


    // ==========================================
    // PAGINATION
    // ==========================================

    const total = await Payment.countDocuments(filter);

    const pages = Math.max(
      1,
      Math.ceil(total / pageSize)
    );

    const currentPage = Math.min(
      pageNumber,
      pages
    );

    const skip = (currentPage - 1) * pageSize;


    // Fetch only selected page

    const payments = await Payment.aggregate([

      {
        $match: filter,
      },

      {
        $addFields: {
          paymentDate: {
            $ifNull: ['$paidAt', '$createdAt'],
          },
        },
      },

      {
        $sort: {
          paymentDate: -1,
          _id: -1,
        },
      },

      {
        $skip: skip,
      },

      {
        $limit: pageSize,
      },

      {
        $project: {
          user: 1,
          course: 1,
          items: 1,
          amount: 1,
          amountInPaise: 1,
          paymentType: 1,
          status: 1,
          fulfillmentStatus: 1,
          fulfilledAt: 1,
          paidAt: 1,
          createdAt: 1,
          razorpayOrderId: 1,
          razorpayPaymentId: 1,
        },
      },

    ]).allowDiskUse(true);


    // Populate only selected payment records

    await Payment.populate(payments, [
      {
        path: 'user',
        select: 'name email',
      },
      {
        path: 'course',
        select: 'title',
      },
      {
        path: 'items.course',
        select: 'title',
      },
    ]);


    // Response

    res.json({
      success: true,

      data: {
        rows: payments,
        total,
        page: currentPage,
        limit: pageSize,
        pages,
      },
    });

  }
);

// ==========================================
// ADMIN — REVENUE STATISTICS
// ==========================================

export const getRevenueStats = asyncHandler(
  async (req, res) => {

    const isRevenuePage = req.query.view === 'report';

    const [
      months,
      totalEnrollments,
      totalUsers,
      totalCourses,
    ] = await Promise.all([

      // Monthly revenue and transaction count

      Payment.aggregate([

        {
          $match: {
            status: 'paid',
          },
        },

        {
          $group: {

            _id: {
              $dateToString: {
                format: '%Y-%m',

                date: {
                  $ifNull: [
                    '$paidAt',
                    '$createdAt',
                  ],
                },

                timezone: 'Asia/Kolkata',
              },
            },

            count: {
              $sum: 1,
            },

            paise: {
              $sum: {
                $ifNull: [
                  '$amountInPaise',
                  {
                    $round: [
                      {
                        $multiply: [
                          '$amount',
                          100,
                        ],
                      },
                      0,
                    ],
                  },
                ],
              },
            },
          },
        },

        {
          $sort: {
            _id: 1,
          },
        },

      ]),

      Enrollment.countDocuments({
        status: {
          $in: ['active', 'completed'],
        },
      }),

      User.countDocuments(),

      Course.countDocuments(),

    ]);


    // Calculate total revenue

    const totalRevenue = months.reduce(
      (sum, item) => sum + item.paise,
      0
    ) / 100;


    // Calculate total transactions

    const totalTransactions = months.reduce(
      (sum, item) => sum + item.count,
      0
    );


    // ==========================================
    // DASHBOARD — LAST SIX MONTHS GRAPH
    // ==========================================

    const now = new Date(
      Date.now() + 330 * 60 * 1000
    );

    const revenueMap = new Map(
      months.map((item) => [
        item._id,
        item,
      ])
    );

    const monthlyRevenue = [];

    for (let i = 5; i >= 0; i--) {

      const date = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth() - i,
          1
        )
      );

      const year = date.getUTCFullYear();

      const month = date.getUTCMonth() + 1;

      const key =
        `${year}-${String(month).padStart(2, '0')}`;

      const existing = revenueMap.get(key);

      monthlyRevenue.push({

        _id: {
          year,
          month,
        },

        revenue: (existing?.paise ?? 0) / 100,

        count: existing?.count ?? 0,

      });
    }


    // Preserve recent payments for existing dashboard consumers

    let recentPayments = [];

    if (!isRevenuePage) {

      recentPayments = await Payment.aggregate([

        {
          $match: {
            status: 'paid',
          },
        },

        {
          $addFields: {
            revenueDate: {
              $ifNull: [
                '$paidAt',
                '$createdAt',
              ],
            },
          },
        },

        {
          $sort: {
            revenueDate: -1,
            _id: -1,
          },
        },

        {
          $limit: 10,
        },

        {
          $project: {
            razorpaySignature: 0,
            lastFulfillmentError: 0,
          },
        },

      ]);

      await Payment.populate(recentPayments, [
        {
          path: 'user',
          select: 'name email',
        },
        {
          path: 'course',
          select: 'title',
        },
        {
          path: 'items.course',
          select: 'title',
        },
      ]);
    }


    // Response

    res.json({
      success: true,

      data: {
        totalRevenue,
        totalTransactions,
        totalEnrollments,
        totalUsers,
        totalCourses,
        monthlyRevenue,

        ...(isRevenuePage
          ? { months }
          : { recentPayments }),
      },
    });

  }
);