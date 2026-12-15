import mongoose from 'mongoose';
import asyncHandler from 'express-async-handler';
import Cart from '../models/Cart.js';
import Wishlist from '../models/Wishlist.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';


// ---> Get Cart

export const getCart = asyncHandler(async (req, res) => {

  const items = await Cart.find({
    user: req.user._id,
  })
    .populate({
      path: 'course',
      match: { isPublished: true },
    })
    .sort({ createdAt: -1 })
    .lean();

  const courses = items
    .filter((item) => item.course)
    .map((item) => item.course);

  const total = courses.reduce(
    (sum, course) => sum + course.price,
    0
  );

  res.json({
    success: true,
    count: courses.length,
    total,
    data: courses,
  });
});


// ---> Add to Cart / Move Wishlist to Cart

export const addToCart = asyncHandler(async (req, res) => {

  const { courseId } = req.params;
  const userId = req.user._id;

  if (!mongoose.isValidObjectId(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  const session = await mongoose.startSession();

  let course;

  try {

    await session.withTransaction(async () => {

      course = await Course.findOne({
        _id: courseId,
        isPublished: true,
      }).session(session);

      if (!course) {
        res.status(404);
        throw new Error('Course not available');
      }

      const enrolled = await Enrollment.exists({
        user: userId,
        course: courseId,
      }).session(session);

      if (enrolled) {
        res.status(400);
        throw new Error('You already own this course');
      }

      // Add course to cart

      await Cart.updateOne(
        {
          user: userId,
          course: courseId,
        },
        {
          $setOnInsert: {
            user: userId,
            course: courseId,
          },
        },
        {
          upsert: true,
          session,
        }
      );

      // Remove course from wishlist

      await Wishlist.deleteOne({
        user: userId,
        course: courseId,
      }).session(session);

    });

    res.json({
      success: true,
      message: 'Course added to cart',
      data: course,
    });

  } finally {
    await session.endSession();
  }
});


// ---> Remove from Cart

export const removeFromCart = asyncHandler(async (req, res) => {

  const { courseId } = req.params;

  if (!mongoose.isValidObjectId(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  await Cart.deleteOne({
    user: req.user._id,
    course: courseId,
  });

  res.json({
    success: true,
    message: 'Course removed from cart',
  });
});


// ---> Move Cart Course to Wishlist

export const moveToWishlist = asyncHandler(async (req, res) => {

  const { courseId } = req.params;
  const userId = req.user._id;

  if (!mongoose.isValidObjectId(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  const session = await mongoose.startSession();

  let course;

  try {

    await session.withTransaction(async () => {

      course = await Course.findOne({
        _id: courseId,
        isPublished: true,
      }).session(session);

      if (!course) {
        res.status(404);
        throw new Error('Course not available');
      }

      const enrolled = await Enrollment.exists({
        user: userId,
        course: courseId,
      }).session(session);

      if (enrolled) {
        res.status(400);
        throw new Error('You already own this course');
      }

      await Wishlist.updateOne(
        {
          user: userId,
          course: courseId,
        },
        {
          $setOnInsert: {
            user: userId,
            course: courseId,
          },
        },
        {
          upsert: true,
          session,
        }
      );

      await Cart.deleteOne({
        user: userId,
        course: courseId,
      }).session(session);

    });

    res.json({
      success: true,
      message: 'Course moved to wishlist',
      data: course,
    });

  } finally {
    await session.endSession();
  }
});


// ---> Merge Visitor Cart After Login

export const mergeCart = asyncHandler(async (req, res) => {

  const { courseIds } = req.body;
  const userId = req.user._id;

  if (
    !Array.isArray(courseIds) ||
    courseIds.length > 100 ||
    courseIds.some(
      (id) =>
        typeof id !== 'string' ||
        !mongoose.isValidObjectId(id)
    )
  ) {
    res.status(400);
    throw new Error('Invalid course IDs');
  }

  const uniqueIds = [...new Set(courseIds)];

  const session = await mongoose.startSession();

  try {

    await session.withTransaction(async () => {

      // Find available courses

      const courses = await Course.find({
        _id: { $in: uniqueIds },
        isPublished: true,
      })
        .select('_id')
        .session(session)
        .lean();

      // Find already purchased courses

      const enrollments = await Enrollment.find({
        user: userId,
        course: { $in: uniqueIds },
      })
        .select('course')
        .session(session)
        .lean();

      const enrolledIds = new Set(
        enrollments.map((item) =>
          item.course.toString()
        )
      );

      // Exclude already purchased courses

      const validIds = courses
        .filter(
          (course) =>
            !enrolledIds.has(course._id.toString())
        )
        .map((course) => course._id);

      if (validIds.length === 0) return;

      // Merge all valid courses in one bulk operation

      await Cart.bulkWrite(
        validIds.map((courseId) => ({
          updateOne: {
            filter: {
              user: userId,
              course: courseId,
            },
            update: {
              $setOnInsert: {
                user: userId,
                course: courseId,
              },
            },
            upsert: true,
          },
        })),
        { session }
      );

      // Remove merged courses from wishlist

      await Wishlist.deleteMany({
        user: userId,
        course: { $in: validIds },
      }).session(session);

    });

    // Return updated cart

    const items = await Cart.find({
      user: userId,
    })
      .populate({
        path: 'course',
        match: { isPublished: true },
      })
      .sort({ createdAt: -1 })
      .lean();

    const courses = items
      .filter((item) => item.course)
      .map((item) => item.course);

    res.json({
      success: true,
      message: 'Cart merged successfully',
      count: courses.length,
      total: courses.reduce(
        (sum, course) => sum + course.price,
        0
      ),
      data: courses,
    });

  } finally {
    await session.endSession();
  }
});

// Why use bulkWrite()?
// Suppose a visitor has 20 courses in their cart.

// Without bulkWrite, we might execute 20 separate database write operations individually.

// With bulkWrite(), we submit the writes together in one bulk operation, reducing database round trips.