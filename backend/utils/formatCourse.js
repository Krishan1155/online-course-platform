import { createThumbnailUrl } from './s3.js';

export const formatCourse = (course) => {

  if (!course) return null;

  const courseData = course.toObject
    ? course.toObject()
    : course;

  return {
    ...courseData,

    thumbnail: courseData.thumbnail?.startsWith('courses/')
      ? createThumbnailUrl(courseData.thumbnail)
      : courseData.thumbnail || '',
  };
};