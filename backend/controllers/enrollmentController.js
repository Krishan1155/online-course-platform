
import asyncHandler from 'express-async-handler';
import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import Progress from '../models/Progress.js';
import Module from '../models/Module.js';
import Lesson from '../models/Lesson.js';
import { formatCourse } from '../utils/formatCourse.js';
import mongoose from 'mongoose';


import {
  createCourseEnrollments,
} from '../services/enrollmentService.js';

const recalculateProgress = async (userId, courseId) => {

  const lessons = await Lesson.find({ course: courseId, }).select('_id');

  const lessonIds = new Set(lessons.map((lesson) => lesson._id.toString()));

  let progress = await Progress.findOne({
    user: userId,
    course: courseId,
  });

  if (!progress) {
    progress = await Progress.create({
      user: userId,
      course: courseId,
      completedLessons: [],
      progressPercentage: 0,
    });
    return progress;
  }

  progress.completedLessons = progress.completedLessons.filter((lessonId) =>
    lessonIds.has(lessonId.toString())
  );

  const totalLessons = lessons.length;
  const completedLessons = progress.completedLessons.length;

  progress.progressPercentage =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  await progress.save();

  return progress;
};

// ----> Enroll in a free course.
export const enrollFreeCourse = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const userId = req.user._id;

  // 1. Validate course ID
  if (!mongoose.isValidObjectId(courseId)) {
    res.status(400);
    throw new Error('Invalid course ID');
  }

  // 2. Start MongoDB session
  const session = await mongoose.startSession();

  let enrollment;

  try {
    await session.withTransaction(async () => {

      // 3. Validate course
      const course = await Course.findOne({
        _id: courseId,
        isPublished: true,
      }).session(session);

      if (!course) {
        res.status(404);
        throw new Error('Course not found or unavailable');
      }

      // 4. Validate course price
      if (course.price !== 0) {
        res.status(400);
        throw new Error(
          'This course requires payment. Use the payment flow.'
        );
      }

      // 5. Check existing enrollment
      const existing = await Enrollment.findOne({
        user: userId,
        course: courseId,
      }).session(session);

      if (existing?.status === 'cancelled') {
        res.status(409);
        throw new Error(
          'Cancelled enrollment requires resolution'
        );
      }

      // 6. Use shared enrollment service
      const enrollments = await createCourseEnrollments({
        userId,
        courseIds: [courseId],
        session,
      });

      enrollment = enrollments[0];
    });

  } finally {
    await session.endSession();
  }

  // 7. Return response after transaction commits
  res.status(200).json({
    success: true,
    message: 'Enrollment successful',
    data: enrollment,
  });
});


// ---> Get courses of current student.
export const getMyEnrollments = asyncHandler(async (req, res) => {

  const enrollments = await Enrollment.find({
    user: req.user._id,
    status: { $in: ['active', 'completed'] },
  })
    .populate(
      'course',
      'title thumbnail instructor totalLessons totalDuration'
    )
    .sort({ enrolledAt: -1 });

  const validEnrollments = enrollments.filter(
    (enrollment) => enrollment.course !== null
  );

  const enrollmentsWithProgress = await Promise.all(
    validEnrollments.map(async (enrollment) => {

      const progress = await recalculateProgress(
        req.user._id,
        enrollment.course._id
      );

      return {
        ...enrollment.toObject(),

        course: formatCourse(enrollment.course),

        progress: progress || {
          progressPercentage: 0,
          completedLessons: [],
        },
      };
    })
  );

  res.json({
    success: true,
    count: enrollmentsWithProgress.length,
    data: enrollmentsWithProgress,
  });
});


// ---> Check whether current user is enrolled.
export const checkEnrollment = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOne({
    user: req.user._id,
    course: req.params.courseId,
    status: { $in: ['active', 'completed'] },
  });

  res.json({
    success: true,
    data: {
      isEnrolled: !!enrollment,
      enrollment,
    },
  });
});

// ----> Get complete course content for an enrolled student.
export const getCourseContent = asyncHandler(async (req, res) => {
  const { courseId } = req.params;

  const enrollment = await Enrollment.findOne({
    user: req.user._id,
    course: courseId,
    status: { $in: ['active', 'completed'] },
  });

  if (!enrollment) {
    res.status(403);
    throw new Error('You are not enrolled in this course');
  }

  const course = await Course.findById(courseId);

  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }

  const progress = await recalculateProgress(
    req.user._id,
    courseId
  );

  const modules = await Module.find({
    course: courseId,
  }).sort({ order: 1 });

  const modulesWithLessons = await Promise.all(
    modules.map(async (mod) => {
      const lessons = await Lesson.find({
        module: mod._id,
      }).sort({ order: 1 });

      const lessonsWithMedia = lessons.map((lesson) => {
        const lessonData = lesson.toObject();

        delete lessonData.videoKey;
        delete lessonData.documentKey;

        return lessonData;
      });

      return {
        ...mod.toObject(),
        lessons: lessonsWithMedia,
      };
    })
  );
  res.json({
    success: true,
    data: {
      course: formatCourse(course),
      modules: modulesWithLessons,
      progress,
    },
  });
});


// ----> Get all enrollments for admin.
export const getAllEnrollments = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find()
    .populate('user', 'name email')
    .populate('course', 'title price')
    .sort({ enrolledAt: -1 });

  res.json({
    success: true,
    count: enrollments.length,
    data: enrollments,
  });
});
