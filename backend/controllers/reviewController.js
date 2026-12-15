import asyncHandler from 'express-async-handler';
import Review from '../models/Review.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import mongoose from 'mongoose';


// ---> Update Course Rating Statistics 

const updateCourseRating = async (courseId) => {
  const reviews = await Review.find({
    course: courseId,
  }).select('rating');

  const ratingCount = reviews.length;

  if (ratingCount === 0) 
  {
    await Course.findByIdAndUpdate(courseId, {
      ratingAverage: 0,
      ratingCount: 0,
      ratingDistribution: {
        five: 0,
        four: 0,
        three: 0,
        two: 0,
        one: 0,
      },
    });

    return;
  }

  const totalRating = reviews.reduce((sum, review) => sum + review.rating, 0);

  const ratingAverage = Number((totalRating / ratingCount).toFixed(1));

  const ratingDistribution = {
    five: reviews.filter((review) => review.rating === 5).length,
    four: reviews.filter((review) => review.rating === 4).length,
    three: reviews.filter((review) => review.rating === 3).length,
    two: reviews.filter((review) => review.rating === 2).length,
    one: reviews.filter((review) => review.rating === 1).length,
  };

  await Course.findByIdAndUpdate(courseId, {
    ratingAverage,
    ratingCount,
    ratingDistribution,
  });
};



// --->Get Course Review  
// Public

// ---> Get Course Reviews with Pagination

export const getCourseReviews = asyncHandler(async (req, res) => {

  const { courseId } = req.params;

  const page = Math.max(
    1,
    parseInt(req.query.page, 10) || 1
  );

  const limit = 4;

  const skip = (page - 1) * limit;

  const course = await Course.findById(courseId)
    .select('_id');

  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const userId = req.user?._id;

  // Fetch reviews and user's own review in parallel

  const [reviews, userReview] = await Promise.all([

    Review.find({ course: courseId })
      .populate('user', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit + 1)
      .lean(),

    userId && page === 1
      ? Review.findOne({
          course: courseId,
          user: userId,
        })
          .select('_id rating comment')
          .lean()
      : Promise.resolve(null),

  ]);

  // Check whether more reviews are available

  const hasMore = reviews.length > limit;

  const currentReviews = reviews.slice(0, limit);

  const safeReviews = currentReviews.map((review) => ({

    _id: review._id,

    rating: review.rating,

    comment: review.comment,

    user: review.user,

    createdAt: review.createdAt,

    helpfulCount: review.helpfulBy.length,

    notHelpfulCount: review.notHelpfulBy.length,

    isHelpful: userId
      ? review.helpfulBy.some(
          (id) => String(id) === String(userId)
        )
      : false,

    isNotHelpful: userId
      ? review.notHelpfulBy.some(
          (id) => String(id) === String(userId)
        )
      : false,

  }));

  res.set('Cache-Control', 'private, no-store');

  res.json({
    success: true,

    count: safeReviews.length,

    data: {
      reviews: safeReviews,

      userReview,

      pagination: {
        page,
        limit,
        hasMore,
        nextPage: hasMore ? page + 1 : null,
      },
    },
  });

});


// ----> Create Review
// Enrolled Students Only

export const createReview = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const { rating, comment } = req.body;

  const course = await Course.findById(courseId);

  if (!course) 
  {
    res.status(404);
    throw new Error('Course not found');
  }

  const enrollment = await Enrollment.findOne({
    user: req.user._id,
    course: courseId,
  });

  if (!enrollment) 
  {
    res.status(403);
    throw new Error('You must be enrolled in this course to write a review');
  }

  const existingReview = await Review.findOne({
    user: req.user._id,
    course: courseId,
  });

  if (existingReview) 
  {
    res.status(400);
    throw new Error('You have already reviewed this course');
  }

  const numericRating = Number(rating);

  if(!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) 
  {
    res.status(400);
    throw new Error('Rating must be between 1 and 5');
  }

  if (typeof comment !== 'string' || !comment.trim()) 
  {
    res.status(400);
    throw new Error('Review comment is required');
  }

  const review = await Review.create({
    user: req.user._id,
    course: courseId,
    rating: numericRating,
    comment: comment.trim(),
  });

  await updateCourseRating(courseId);

  const populatedReview = await Review.findById(
    review._id
  ).populate('user', 'name');

  res.status(201).json({
    success: true,
    message: 'Review submitted successfully',
    data: populatedReview,
  });
});


// ---> Update Own Review

export const updateReview = asyncHandler(async (req, res) => {
  const {reviewId} = req.params;
  const {rating,comment} = req.body;

  const review = await Review.findById(reviewId);

  if (!review) 
  {
    res.status(404);
    throw new Error('Review not found');
  }

  if (review.user.toString() !== req.user._id.toString()) 
  {
    res.status(403);
    throw new Error('You can only edit your own review');
  }

  const numericRating = Number(rating);

  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) 
  {
    res.status(400);
    throw new Error('Rating must be between 1 and 5');
  }

  if (!comment || !comment.trim()) 
  {
    res.status(400);
    throw new Error('Review comment is required');
  }

  review.rating = numericRating;
  review.comment = comment.trim();

  await review.save();

  await updateCourseRating(review.course);

  const updatedReview = await Review.findById(review._id).populate('user', 'name');

  res.json({
    success: true,
    message: 'Review updated successfully',
    data: updatedReview,
  });
});


// ----> Delete Own Review

export const deleteReview = asyncHandler(async (req, res) => {
  const { reviewId } = req.params;

  const review = await Review.findById(reviewId);

  if(!review) 
  {
    res.status(404);
    throw new Error('Review not found');
  }

  if(review.user.toString() !== req.user._id.toString()) 
  {
    res.status(403);
    throw new Error('You can only delete your own review');
  }

  const courseId = review.course;

  await review.deleteOne();

  await updateCourseRating(courseId);

  res.json({
    success: true,
    message: 'Review deleted successfully',
  });
});


// --->  Helpful / Not Helpful

// ---> Helpful / Not Helpful / Remove Vote

export const markReviewHelpful = asyncHandler(
  async (req, res) => {

    const { reviewId } = req.params;

    const { helpful } = req.body;

    // Validate review ID

    if (!mongoose.isValidObjectId(reviewId)) {
      res.status(400);
      throw new Error('Invalid review ID');
    }

    // true  = Helpful
    // false = Not Helpful
    // null  = Remove vote

    if (
      helpful !== true &&
      helpful !== false &&
      helpful !== null
    ) {
      res.status(400);
      throw new Error('Invalid vote');
    }

    const userId = new mongoose.Types.ObjectId(
      req.user._id
    );

    // Remove current user from both voting arrays

    const removePreviousVote = (field) => ({
      $filter: {
        input: {
          $ifNull: [`$${field}`, []],
        },
        as: 'voter',
        cond: {
          $ne: ['$$voter', userId],
        },
      },
    });

    // Atomically remove previous vote and add new vote

    const review = await Review.findOneAndUpdate(

      { _id: reviewId },

      [
        {
          $set: {

            helpfulBy: {
              $concatArrays: [
                removePreviousVote('helpfulBy'),
                helpful === true ? [userId] : [],
              ],
            },

            notHelpfulBy: {
              $concatArrays: [
                removePreviousVote('notHelpfulBy'),
                helpful === false ? [userId] : [],
              ],
            },

          },
        },
      ],

      {
        new: true,
        timestamps: false,
      }

    )
      .select('helpfulBy notHelpfulBy')
      .lean();

    if (!review) {
      res.status(404);
      throw new Error('Review not found');
    }

    res.json({

      success: true,

      data: {

        helpfulCount: review.helpfulBy.length,

        notHelpfulCount: review.notHelpfulBy.length,

        isHelpful: review.helpfulBy.some(
          (id) => String(id) === String(userId)
        ),

        isNotHelpful: review.notHelpfulBy.some(
          (id) => String(id) === String(userId)
        ),

      },

    });

  }
);