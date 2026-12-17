import asyncHandler from 'express-async-handler';
import Course from '../models/Course.js';
import Module from '../models/Module.js';
import Lesson from '../models/Lesson.js';
import Enrollment from '../models/Enrollment.js';
import Review from '../models/Review.js';
import Progress from '../models/Progress.js';
import path from 'node:path';
import mongoose from 'mongoose';
import CleanupJob from '../models/CleanupJob.js';
import Wishlist from '../models/Wishlist.js';
import Cart from '../models/Cart.js';

import {
  uploadThumbnailToS3,
  deleteFromS3,
} from '../utils/s3.js';

import { formatCourse } from '../utils/formatCourse.js';

import { randomUUID } from 'node:crypto';




// Update  Course STATISTICS

const updateCourseStats = async (courseId) => {
  const lessons = await Lesson.find({ course: courseId });

  const totalLessons = lessons.length;

  const totalDuration = lessons.reduce((sum, lesson) =>
    sum + (lesson.duration || 0), 0
  );

  await Course.findByIdAndUpdate(courseId, {
    totalLessons,
    totalDuration,
  });
};


// Get All Published Courses
// ---> Get All Published Courses

export const getCourses = asyncHandler(async (req, res) => {

  const {
    search,
    category,
    level,
    minPrice,
    maxPrice,
    sort,
  } = req.query;

  const filter = { isPublished: true };

  const searchText = search?.trim();

  // ---> Search Courses

  if (searchText) 
  {

    const escapeRegex = (value) =>
      value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const searchRegex = new RegExp(escapeRegex(searchText),'i');

    filter.$or = [
      { title: searchRegex },
      { description: searchRegex },
      { category: searchRegex },
      { instructor: searchRegex },
    ];
  }

  // ---> Apply Filters

  if (category) filter.category = category;

  if (level) filter.level = level;

  if (minPrice !== undefined && minPrice !== '') 
  {
    filter.price = {
      ...filter.price,
      $gte: Number(minPrice),
    };
  }

  if (maxPrice !== undefined && maxPrice !== '') 
  {
    filter.price = {
      ...filter.price,
      $lte: Number(maxPrice),
    };
  }

  // ---> Sorting

  let sortOption = { createdAt: -1 };

  if (sort === 'price-asc') 
  {
    sortOption = { price: 1, title: 1 };
  } 
  else if (sort === 'price-desc') 
  {
    sortOption = { price: -1, title: 1 };
  } 
  else if (sort === 'title') 
  {
    sortOption = { title: 1 };
  }

  // ---> Fetch Courses

  const courses = await Course.find(filter)
    .sort(sortOption)
    .populate('createdBy', 'name');

  let result = courses;

  // ---> Search Ranking

  if (searchText) 
  {

    const query = searchText.toLowerCase();

    const getRank = (course) => {

      const title = (course.title || '').toLowerCase();

      if (title === query) return 0;

      if (title.startsWith(query)) return 1;

      if (title.includes(query)) return 2;

      return 3;
    };

    result = [...courses].sort((a, b) => getRank(a) - getRank(b));
  }

  // ---> Fetch Student Enrollments

  let enrolledCourseIds = new Set();

  if (['student', 'admin'].includes(req.user?.role) && result.length > 0) 
  {

    const enrollments = await Enrollment.find({
      user: req.user._id,

      course: 
      {
        $in: result.map((course) => course._id),
      },

      status: 
      {
        $in: ['active', 'completed'],
      },

    })
      .select('course -_id')
      .lean();

    enrolledCourseIds = new Set(
      enrollments.map((item) =>
        String(item.course)
      )
    );
  }

  // ---> Add Enrollment Status

  const formattedCourses = result.map((course) => ({
    ...formatCourse(course),

    isEnrolled: enrolledCourseIds.has(
      String(course._id)
    ),
  }));

  // Prevent shared caching of personalized responses
  res.set('Cache-Control', 'private, no-store');

  res.json({
    success: true,
    count: formattedCourses.length,
    data: formattedCourses,
  });
});



// ----> Get Course By Id

export const getCourseById = asyncHandler(async (req, res) => {

  const course = await Course.findById(req.params.id)
    .populate('createdBy', 'name email');

  if (!course) 
  {
    res.status(404);
    throw new Error('Course not found');
  }

  if (!course.isPublished) 
  {
    res.status(404);
    throw new Error('Course not found');
  }

  const modules = await Module.find({
    course: course._id,
  }).sort({ order: 1 });

  const modulesWithLessons = await Promise.all(
    modules.map(async (mod) => {
      const lessons = await Lesson.find({
        module: mod._id,
      }).sort({ order: 1 });

      return {
        ...mod.toObject(),
        lessons,
      };
    })
  );

  let isEnrolled = false;

  if (['student', 'admin'].includes(req.user?.role)) 
  {

    const enrollment = await Enrollment.exists({
      user: req.user._id,
      course: course._id,

      status: 
      {
        $in: ['active', 'completed'],
      },
    });

    isEnrolled = !!enrollment;
  }

  res.set('Cache-Control', 'private, no-store');

  res.json({
    success: true,
    data: {
      ...formatCourse(course),
      modules: modulesWithLessons,
      isEnrolled,
    },
  });
});


// Get Categories

export const getCategories = asyncHandler(async (req, res) => {
  const categories = await Course.distinct('category', {
    isPublished: true,
  });

  res.json({
    success: true,
    data: categories,
  });
});


// ----> Create Course


export const createCourse = asyncHandler(async (req, res) => {

  const {
    title,
    description,
    price,
    category,
    level,
    instructor,
    isPublished,
  } = req.body;

  const courseData = {
    title,
    description,
    price: price || 0,
    category,
    level: level || 'beginner',
    instructor,
    isPublished: isPublished === 'true' || isPublished === true,
    createdBy: req.user._id,
  };

  const course = await Course.create(courseData);

  let uploadedThumbnailKey = null;

  try {
    if (req.file) 
    {
      const extension = path.extname(req.file.originalname).toLowerCase();

      uploadedThumbnailKey = `courses/${course._id}/thumbnail/${randomUUID()}${extension}`;

      await uploadThumbnailToS3({
        buffer: req.file.buffer,
        key: uploadedThumbnailKey,
        contentType: req.file.mimetype,
      });

      course.thumbnail = uploadedThumbnailKey;

      await course.save();
    }
  } 
  catch (error) 
  {
    // Delete uploaded S3 thumbnail if it exists
    if (uploadedThumbnailKey) 
    {
      try 
      {
        await deleteFromS3(uploadedThumbnailKey);
      } 
      catch (cleanupError) 
      {
        console.error('New thumbnail cleanup failed:', cleanupError);
      }
    }

    // Delete the course record
    await Course.findByIdAndDelete(course._id);

    throw error;
  }

  res.status(201).json({
    success: true,
    data: formatCourse(course),
  });
});



// ---> Update Course


export const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (!course) 
  {
    res.status(404);
    throw new Error('Course not found');
  }

  const {
    title,
    description,
    price,
    category,
    level,
    instructor,
    isPublished,
  } = req.body;

  course.title = title ?? course.title;
  course.description = description ?? course.description;
  course.price = price !== undefined ? price : course.price;
  course.category = category ?? course.category;
  course.level = level ?? course.level;
  course.instructor = instructor ?? course.instructor;

  if (isPublished !== undefined) 
  {
    course.isPublished = isPublished === 'true' || isPublished === true;
  }

  let newThumbnailKey = null;
  let oldThumbnail = course.thumbnail;

  try {

    // Upload new thumbnail if admin selected one
    if (req.file) 
    {

      const extension = path.extname(req.file.originalname).toLowerCase();

      newThumbnailKey = `courses/${course._id}/thumbnail/${randomUUID()}${extension}`;

      await uploadThumbnailToS3({
        buffer: req.file.buffer,
        key: newThumbnailKey,
        contentType: req.file.mimetype,
      });

      course.thumbnail = newThumbnailKey;
    }

    await course.save();

  } 
  catch (error) 
  {

    // Remove newly uploaded thumbnail if database update fails
    if (newThumbnailKey) 
    {
      try 
      {
        await deleteFromS3(newThumbnailKey);
      } 
      catch (cleanupError) 
      {
        console.error('New thumbnail cleanup failed:', cleanupError);
      }
    }

    throw error;
  }

  // Delete previous thumbnail after successful database update

  if (newThumbnailKey && oldThumbnail) 
  {
    try 
    {

      if (oldThumbnail.startsWith('courses/')) 
      {
        await deleteFromS3(oldThumbnail);
      }
    } 
    catch (error) 
    {
      console.error('Old thumbnail cleanup failed:',error);
    }
  }

  res.json({
    success: true,
    data: formatCourse(course),
  });
});



// ---> Delete Course

export const deleteCourse = asyncHandler(
  async (req, res) => {

    const courseId = req.params.id;

    // Validate course ID
    if (!mongoose.isValidObjectId(courseId)) 
    {
      res.status(400);
      throw new Error('Invalid course ID');
    }

    const session = await mongoose.startSession();

    try {

       await session.withTransaction(async () => {

        const course = await Course.findById(courseId).session(session);

        if (!course) 
        {
          res.status(404);
          throw new Error('Course not found');
        }

        // Delete related MongoDB documents
        await Lesson.deleteMany({ course: course._id, }).session(session);
        await Module.deleteMany({ course: course._id, }).session(session);
        await Review.deleteMany({ course: course._id, }).session(session);
        await Enrollment.deleteMany({ course: course._id, }).session(session);
        await Progress.deleteMany({ course: course._id, }).session(session);
        await Wishlist.deleteMany({ course: course._id, }).session(session);
        await Cart.deleteMany({ course: course._id }).session(session);
        await Course.deleteOne({ _id: course._id, }).session(session);


        // Create outbox job in the same transaction
        await CleanupJob.create(
          [
            {
              courseId: course._id,
              courseTitle: course.title, // use at failed time. 
              s3Prefix: `courses/${course._id}/`,
              status: 'PENDING',
            },
          ],
          { session }
        );
      });
    }
    finally 
    {
      await session.endSession();
    }

    res.status(200).json({
      success: true,
      message: 'Course deleted successfully. Media cleanup scheduled.',
      cleanupStatus: 'PENDING',
    });
  }
);



// Get Admin Courses

export const getAdminCourses = asyncHandler(async (req, res) => {

  const courses = await Course.find()
    //newest first
    .sort({ createdAt: -1 })
    .populate('createdBy', 'name');

  res.json({
    success: true,
    count: courses.length,
    data: courses.map(formatCourse),
  });
});


// ---> Get Admin Course By ID

export const getAdminCourseById = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);

  if (!course) 
  {
    res.status(404);
    throw new Error('Course not found');
  }

  const modules = await Module.find({
    course: course._id,
  }).sort({ order: 1 });

  const modulesWithLessons = await Promise.all(
    modules.map(async (mod) => {
      const lessons = await Lesson.find({
        module: mod._id,
      }).sort({ order: 1 });

      return {
        ...mod.toObject(),
        lessons,
      };
    })
  );

  res.json({
    success: true,
    data: {
      ...formatCourse(course),
      modules: modulesWithLessons,
    },
  });
});


// --->EXPORT COURSE STATISTICS HELPER

export { updateCourseStats };