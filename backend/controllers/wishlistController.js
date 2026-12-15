import mongoose from 'mongoose';
import asyncHandler from 'express-async-handler';
import Wishlist from '../models/Wishlist.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import Cart from '../models/Cart.js';


// ---> Get Wishlist

export const getWishlist = asyncHandler(async (req, res) => {

  const items = await Wishlist.find({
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

  res.json({
    success: true,
    count: courses.length,
    data: courses,
  });
});


// ---> Add to Wishlist

export const addToWishlist = asyncHandler(async (req, res) => {

  const { courseId } = req.params;
  const userId = req.user._id;

  if (!mongoose.isValidObjectId(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  const course = await Course.findOne({
    _id: courseId,
    isPublished: true,
  });

  if (!course) {
    res.status(404);
    throw new Error('Course not available');
  }

  const enrolled = await Enrollment.exists({
    user: userId,
    course: courseId,
  });

  if (enrolled) {
    res.status(400);
    throw new Error('You already own this course');
  }

  const inCart = await Cart.exists({
    user: userId,
    course: courseId,
  });

  if (inCart) {
    res.status(409);
    throw new Error('Course is already in your cart');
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
    { upsert: true }
  );

  res.json({
    success: true,
    message: 'Course added to wishlist',
    data: course,
  });
});


// ---> Remove from Wishlist

export const removeFromWishlist = asyncHandler(async (req, res) => {

  const { courseId } = req.params;

  if (!mongoose.isValidObjectId(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  await Wishlist.deleteOne({
    user: req.user._id,
    course: courseId,
  });

  res.json({
    success: true,
    message: 'Course removed from wishlist',
  });
});