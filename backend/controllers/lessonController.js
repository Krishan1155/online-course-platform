
import asyncHandler from 'express-async-handler';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import ffprobeStatic from 'ffprobe-static';

import Lesson from '../models/Lesson.js';
import Module from '../models/Module.js';
import Progress from '../models/Progress.js';
import { updateCourseStats } from './courseController.js';
import { uploadToS3, deleteFromS3, createSignedMediaUrl } from '../utils/s3.js';
import Enrollment from '../models/Enrollment.js';

//Convert execFile into a Promise-based function so we can use async/await.
const execFileAsync = promisify(execFile);

const BUCKET_PREFIX = 'courses';

const getUploadedFile = (req, fieldName) =>
  req.files?.[fieldName]?.[0] || null;

const cleanupTempFiles = async (files = []) => {
  await Promise.all(
    files.filter(Boolean).map(async (file) => {
      try {
        await unlink(file.path);
      } catch (error) {
        if (error.code !== 'ENOENT') {
          console.error('Temporary file cleanup failed:', error.message);
        }
      }

    })
  );
};


const getVideoDurationMinutes = async (filePath) => {

  if (!ffprobeStatic?.path) {
    throw new Error('FFprobe is unavailable. Check the ffprobe-static installation.');
  }

  const { stdout } = await execFileAsync(
    ffprobeStatic.path,

    //command-line arguments
    [
      '-v', 'error', // Display only errors
      '-show_entries', 'format=duration', //Extract video duration
      '-of', 'default=noprint_wrappers=1:nokey=1', //Return only the duration value
      filePath,
    ],
    { timeout: 60000 } //60 sec
  );

  const seconds = Number(stdout.trim());

  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error('Could not extract the uploaded video duration.');
  }

  // Store minutes to match the existing Lesson.duration field.
  return Math.round((seconds / 60) * 10) / 10;
};



const makeS3Key = (courseId, moduleId, file, type) => {

  const extension = path.extname(file.originalname).toLowerCase();

  return `${BUCKET_PREFIX}/${courseId}/modules/${moduleId}/${type}/${randomUUID()}${extension}`;
};



//updating progress of each stundet , perticular course.
const refreshCourseProgress = async (courseId) => {

  const lessons = await Lesson.find({
    course: courseId,
  }).select('_id');

  const lessonIds = new Set(
    lessons.map((lesson) => lesson._id.toString())
  );

  const progressRecords = await Progress.find({
    course: courseId,
  });

  await Promise.all(
    progressRecords.map(async (progress) => {
      progress.completedLessons = progress.completedLessons.filter((lessonId) =>
        lessonIds.has(lessonId.toString())
      );

      progress.progressPercentage = lessons.length > 0 ?
        Math.round((progress.completedLessons.length / lessons.length) * 100) : 0;
      await progress.save();
    })
  );
};

// Delete old objects after the database update succeeds.
// This function is used to delete old files from AWS S3 after a lesson has been successfully updated.
const deleteOldS3Objects = async (keys = []) => {
  for (const key of new Set(keys.filter(Boolean))) //If the same S3 key accidentally appears multiple times, we only want to attempt deleting it once.
  {
    try {
      await deleteFromS3(key);
    }
    catch (error) {
      console.error(`Could not delete old S3 object "${key}":`, error.message);
    }
  }
};



// Create Lesson

export const createLesson = asyncHandler(async (req, res) => {
  const { moduleId } = req.params;

  const videoFile = getUploadedFile(req, 'video');
  const documentFile = getUploadedFile(req, 'document');
  const tempFiles = [videoFile, documentFile];
  const uploadedKeys = [];

  try {
    const {
      title,
      description,
      contentType,
      documentType,
      documentText,
      documentUrl,
      duration: manualDuration, // NEW
    } = req.body;

    const moduleDoc = await Module.findById(moduleId);

    if (!moduleDoc) {
      res.status(404);
      throw new Error('Module not found');
    }

    if (!title?.trim()) {
      res.status(400);
      throw new Error('Lesson title is required');
    }

    if (videoFile && documentFile) {
      res.status(400);
      throw new Error('Upload either a video or a document, not both.');
    }

    const selectedContentType = contentType || 'video';   // video/document

    if (!['video', 'document'].includes(selectedContentType)) {
      res.status(400);
      throw new Error('Invalid lesson content type.');
    }

    const selectedDocumentType = selectedContentType === 'document' ? documentType || 'pdf' : '';

    let videoKey = '';
    let documentKey = '';
    let finalDocumentUrl = documentUrl?.trim() || '';
    let finalDocumentText = '';

    let duration = 0;

    // NEW: Validate manual document duration
    if (selectedContentType === 'document') {
      if (manualDuration !== undefined) {
        const parsedDuration = Number(manualDuration);

        if (
          (typeof manualDuration !== 'string' &&
            typeof manualDuration !== 'number') ||
          String(manualDuration).trim() === '' ||
          !Number.isFinite(parsedDuration) ||
          parsedDuration < 0
        ) {
          res.status(400);
          throw new Error(
            'Duration must be a valid non-negative number.'
          );
        }

        duration = parsedDuration;
      }
    }

    if (selectedContentType === 'video') {
      if (!videoFile) {
        res.status(400);
        throw new Error('Please upload a video file.');
      }

      duration = await getVideoDurationMinutes(videoFile.path);

      videoKey = makeS3Key(moduleDoc.course, moduleId, videoFile, 'videos');

      await uploadToS3({
        filePath: videoFile.path,
        key: videoKey,
        contentType: videoFile.mimetype,
      });

      uploadedKeys.push(videoKey);
    }
    else {
      if (videoFile) {
        res.status(400);
        throw new Error('A document lesson cannot contain a video.');
      }

      if (!['pdf', 'url', 'text'].includes(selectedDocumentType)) {
        res.status(400);
        throw new Error('Invalid document type.');
      }

      if (selectedDocumentType === 'pdf') {
        if (!documentFile) {
          res.status(400);
          throw new Error('Please upload a PDF document.');
        }

        documentKey = makeS3Key(
          moduleDoc.course,
          moduleId,
          documentFile,
          'documents'
        );

        await uploadToS3({
          filePath: documentFile.path,
          key: documentKey,
          contentType: 'application/pdf',
        });

        uploadedKeys.push(documentKey);
        finalDocumentUrl = '';
      }

      if (selectedDocumentType === 'url' && !finalDocumentUrl) {
        res.status(400);
        throw new Error('Documentation URL is required.');
      }

      if (selectedDocumentType === 'text') {
        if (!documentText?.trim()) {
          res.status(400);
          throw new Error('Document text is required.');
        }
        finalDocumentText = documentText.trim();
      }
    }

    const lessonCount = await Lesson.countDocuments({ module: moduleId });

    const lesson = await Lesson.create({
      module: moduleId,
      course: moduleDoc.course,
      title: title.trim(),
      description: description || '',
      contentType: selectedContentType,
      videoKey,
      documentType: selectedDocumentType,
      documentUrl: finalDocumentUrl,
      documentKey,
      documentText: finalDocumentText,
      duration,
      order: lessonCount + 1,
    });

    await refreshCourseProgress(moduleDoc.course);

    await updateCourseStats(moduleDoc.course);

    res.status(201).json({
      success: true,
      data: lesson,
    });
  }
  catch (error) //MongoDB lesson creation fails
  {
    await deleteOldS3Objects(uploadedKeys);
    throw error;
  }
  finally {
    await cleanupTempFiles(tempFiles);
  }
});




// ---> Update Lesson

export const updateLesson = asyncHandler(async (req, res) => {

  const videoFile = getUploadedFile(req, 'video');
  const documentFile = getUploadedFile(req, 'document');

  const tempFiles = [videoFile, documentFile];

  const newlyUploadedKeys = [];
  const oldKeysToDelete = [];

  try {

    // FIX 1: Move lesson lookup inside try block
    // Ensures temporary files are cleaned up even if lookup fails.

    let lesson = await Lesson.findById(req.params.id);

    if (!lesson) {
      res.status(404);
      throw new Error('Lesson not found');
    }

    const {
      title,
      description,
      contentType,
      documentType,
      documentText,
      documentUrl,
      duration,
      order,
    } = req.body;


    // ---> Validate uploaded files

    if (videoFile && documentFile) {
      res.status(400);
      throw new Error('Upload either a video or a PDF, not both.');
    }


    // ---> Determine lesson content type

    const nextContentType = contentType ?? lesson.contentType;

    const nextDocumentType =
      nextContentType === 'document'
        ? documentType ||
          (lesson.contentType === 'document'
            ? lesson.documentType
            : 'pdf')
        : '';


    // ---> Validate content type

    if (!['video', 'document'].includes(nextContentType)) {
      res.status(400);
      throw new Error('Invalid lesson content type.');
    }

    if (
      nextContentType === 'document' &&
      !['pdf', 'url', 'text'].includes(nextDocumentType)
    ) {
      res.status(400);
      throw new Error('Invalid document type.');
    }


    // ---> Validate duration

    let parsedDuration;

    if (duration !== undefined) {

      parsedDuration = Number(duration);

      if (
        (typeof duration !== 'string' &&
          typeof duration !== 'number') ||
        String(duration).trim() === '' ||
        !Number.isFinite(parsedDuration) ||
        parsedDuration < 0
      ) {
        res.status(400);
        throw new Error(
          'Duration must be a valid non-negative number.'
        );
      }
    }


    // ---> Update basic fields

    if (title !== undefined) {

      if (!title.trim()) {
        res.status(400);
        throw new Error('Lesson title is required.');
      }

      lesson.title = title.trim();
    }

    if (description !== undefined) {
      lesson.description = description;
    }


    // ==========================================
    // VIDEO LESSON
    // ==========================================

    if (nextContentType === 'video') {

      if (documentFile) {
        res.status(400);
        throw new Error(
          'A video lesson cannot contain a document upload.'
        );
      }


      // Collect old document key for deletion after saving.

      if (lesson.documentKey) {
        oldKeysToDelete.push(lesson.documentKey);
      }


      // Clear document-related fields.

      lesson.documentType = '';
      lesson.documentKey = '';
      lesson.documentUrl = '';
      lesson.documentText = '';


      // Upload new video.

      if (videoFile) {

        // Automatically calculate video duration using FFprobe.

        const extractedDuration =
          await getVideoDurationMinutes(videoFile.path);

        const newVideoKey = makeS3Key(
          lesson.course,
          lesson.module,
          videoFile,
          'videos'
        );

        await uploadToS3({
          filePath: videoFile.path,
          key: newVideoKey,
          contentType: videoFile.mimetype,
        });

        newlyUploadedKeys.push(newVideoKey);


        // Collect previous video key for deletion.

        if (lesson.videoKey) {
          oldKeysToDelete.push(lesson.videoKey);
        }

        lesson.videoKey = newVideoKey;
        lesson.duration = extractedDuration;
      }

      // A document cannot be converted into a video
      // without uploading a video file.

      else if (
        lesson.contentType !== 'video' ||
        !lesson.videoKey
      ) {
        res.status(400);
        throw new Error('Please upload a video file.');
      }
    }


    // ==========================================
    // DOCUMENT LESSON
    // ==========================================

    if (nextContentType === 'document') {

      if (videoFile) {
        res.status(400);
        throw new Error(
          'A document lesson cannot contain a video upload.'
        );
      }


      // Collect the previous video key when switching
      // from video to document.

      if (
        lesson.contentType === 'video' &&
        lesson.videoKey
      ) {
        oldKeysToDelete.push(lesson.videoKey);
      }


      // Clear the previous video reference.

      lesson.videoKey = '';

      lesson.documentType = nextDocumentType;


      // FIX 2: Handle document duration correctly.

      if (parsedDuration !== undefined) {

        // Admin provided a manual reading duration.

        lesson.duration = parsedDuration;
      }
      else if (lesson.contentType === 'video') {

        // Switching from video to document without
        // providing a manual duration.

        lesson.duration = 0;
      }

      // If updating an existing document without providing
      // duration, preserve its existing duration.


      // ==========================================
      // PDF DOCUMENT
      // ==========================================

      if (nextDocumentType === 'pdf') {

        lesson.documentText = '';

        if (documentFile) {

          const newDocumentKey = makeS3Key(
            lesson.course,
            lesson.module,
            documentFile,
            'documents'
          );

          await uploadToS3({
            filePath: documentFile.path,
            key: newDocumentKey,
            contentType: 'application/pdf',
          });

          newlyUploadedKeys.push(newDocumentKey);


          // Collect previous PDF key for deletion.

          if (lesson.documentKey) {
            oldKeysToDelete.push(lesson.documentKey);
          }

          lesson.documentKey = newDocumentKey;
          lesson.documentUrl = '';
        }

        else if (documentUrl !== undefined) {

          if (!documentUrl.trim()) {
            res.status(400);
            throw new Error('PDF URL cannot be empty.');
          }

          if (lesson.documentKey) {
            oldKeysToDelete.push(lesson.documentKey);
          }

          lesson.documentKey = '';
          lesson.documentText = '';
          lesson.documentUrl = documentUrl.trim();
        }

        // Allow updating the title or description
        // without uploading the existing PDF again.

        else if (
          !lesson.documentKey &&
          !lesson.documentUrl
        ) {
          res.status(400);
          throw new Error('Please upload a PDF document.');
        }
      }


      // ==========================================
      // WEB URL
      // ==========================================

      if (nextDocumentType === 'url') {

        const nextUrl = documentUrl ?? lesson.documentUrl;

        if (!nextUrl?.trim()) {
          res.status(400);
          throw new Error('Documentation URL is required.');
        }

        if (lesson.documentKey) {
          oldKeysToDelete.push(lesson.documentKey);
        }

        lesson.documentKey = '';
        lesson.documentUrl = nextUrl.trim();
        lesson.documentText = '';
      }


      // ==========================================
      // TEXT CONTENT
      // ==========================================

      if (nextDocumentType === 'text') {

        if (documentText !== undefined) {
          lesson.documentText = documentText;
        }

        if (!lesson.documentText?.trim()) {
          res.status(400);
          throw new Error('Document text is required.');
        }

        if (lesson.documentKey) {
          oldKeysToDelete.push(lesson.documentKey);
        }

        lesson.documentKey = '';
        lesson.documentUrl = '';
      }
    }


    // ==========================================
    // SAVE AND UPDATE COURSE STATISTICS
    // ==========================================

    lesson.contentType = nextContentType;

    lesson = await lesson.save();


    // SAFEGUARD: MongoDB has successfully saved the lesson.
    // Do not delete newly uploaded files if a later step fails.

    newlyUploadedKeys.length = 0;


    // Update course duration and lesson count.

    await updateCourseStats(lesson.course);


    // Delete previous S3 files after successful database save.

    await deleteOldS3Objects(oldKeysToDelete);


    res.json({
      success: true,
      data: lesson,
    });

  }
  catch (error) {

    // Remove newly uploaded S3 files if the lesson
    // update fails before a confirmed database save.

    await deleteOldS3Objects(newlyUploadedKeys);

    throw error;
  }
  finally {

    // Always attempt to remove temporary files.
    await cleanupTempFiles(tempFiles);
  }
});



// Delete Lesson

export const deleteLesson = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id);

  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }

  const courseId = lesson.course;
  const oldKeys = [lesson.videoKey, lesson.documentKey];

  const moduleId = lesson.module;
  const deletedOrder = lesson.order;

  await lesson.deleteOne();

  await Lesson.updateMany(
    {
      module: moduleId,
      order: { $gt: deletedOrder },
    },
    {
      $inc: { order: -1 },
    }
  );

  await refreshCourseProgress(courseId);
  await updateCourseStats(courseId);
  await deleteOldS3Objects(oldKeys);

  res.json({
    success: true,
    message: 'Lesson deleted successfully',
  });
});




// Get Lesson By ID
export const getLessonById = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id);

  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }

  const lessonData = lesson.toObject();

  // Do not expose private S3 object keys.
  delete lessonData.videoKey;
  delete lessonData.documentKey;

  res.json({
    success: true,
    data: lessonData,
  });
});


// Get playback URL for a selected lesson.
export const getLessonPlaybackUrl = asyncHandler(async (req, res) => {
  const { courseId, lessonId } = req.params;

  //Find the selected lesson.
  const lesson = await Lesson.findOne({
    _id: lessonId,
    course: courseId,
  });


  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }


  // Check student enrollment.
  const enrollment = await Enrollment.findOne({
    user: req.user._id,
    course: courseId,
    status: { $in: ['active', 'completed'] },
    //Your playback API must enforce the same enrollment rule as your course-content API. Otherwise, a cancelled student could still request a new S3 playback URL.

  });



  if (!enrollment) {
    res.status(403);
    throw new Error('You are not enrolled in this course');
  }


  // Get the S3 key.
  const mediaKey = lesson.contentType === 'video' ? lesson.videoKey : lesson.documentKey;

  if (!mediaKey) {
    res.status(404);
    throw new Error('Media file not found');
  }

  // Generate URL only for this lesson.
  const { playbackUrl, expiresAt } = await createSignedMediaUrl(mediaKey);

  res.json({
    success: true,
    data: {
      playbackUrl,
      expiresAt,
    },
  });
});