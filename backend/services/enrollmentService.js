import Enrollment from '../models/Enrollment.js';
import Progress from '../models/Progress.js';
import Cart from '../models/Cart.js';
import Wishlist from '../models/Wishlist.js';

export const createCourseEnrollments = async ({
  userId,
  courseIds,
  paymentId = null,
  session,
}) => {
  if (!session?.inTransaction()) {
    throw new Error('An active transaction is required');
  }

  if (!Array.isArray(courseIds) || courseIds.length === 0) {
    throw new Error('At least one course is required');
  }

  const uniqueCourseIds = [
    ...new Set(courseIds.map((id) => id.toString())),
  ];

  const enrollments = [];

  for (const courseId of uniqueCourseIds) {
    const enrollmentData = {
      user: userId,
      course: courseId,
      status: 'active',
      enrolledAt: new Date(),
    };

    if (paymentId) {
      enrollmentData.payment = paymentId;
    }

    // Create enrollment without overwriting existing data
    const enrollment = await Enrollment.findOneAndUpdate(
      {
        user: userId,
        course: courseId,
      },
      {
        $setOnInsert: enrollmentData,
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        session,
      }
    );

    if (enrollment.status === 'cancelled') {
      const error = new Error(
        'Cancelled enrollment requires resolution'
      );

      error.requiresReview = true;
      throw error;
    }

    // Prevent conflicting paid enrollments
    if (
      paymentId &&
      enrollment.payment?.toString() !== paymentId.toString()
    ) {
      const error = new Error(
        'Course already enrolled through another purchase'
      );

      error.requiresReview = true;
      throw error;
    }

    // Initialize progress without resetting existing progress
    await Progress.updateOne(
      {
        user: userId,
        course: courseId,
      },
      {
        $setOnInsert: {
          user: userId,
          course: courseId,
          completedLessons: [],
          playbackPositions: [],
          progressPercentage: 0,
        },
      },
      {
        upsert: true,
        runValidators: true,
        session,
      }
    );

    enrollments.push(enrollment);
  }

  // Remove purchased courses from cart
  await Cart.deleteMany(
    {
      user: userId,
      course: { $in: uniqueCourseIds },
    },
    { session }
  );

  // Remove purchased courses from wishlist
  await Wishlist.deleteMany(
    {
      user: userId,
      course: { $in: uniqueCourseIds },
    },
    { session }
  );

  return enrollments;
};