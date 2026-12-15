import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import connectDB from './config/db.js';

import { startS3CleanupWorker } from './workers/s3CleanupWorker.js';

import CleanupJob from './models/CleanupJob.js';

import {
  notFound,
  errorHandler,
} from './middleware/errorMiddleware.js';



import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import moduleRoutes from './routes/moduleRoutes.js';
import lessonRoutes from './routes/lessonRoutes.js';
import enrollmentRoutes from './routes/enrollmentRoutes.js';
import progressRoutes from './routes/progressRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';  
import cleanupJobRoutes from './routes/cleanupJobRoutes.js';

import wishlistRoutes from './routes/wishlistRoutes.js';
import cartRoutes from './routes/cartRoutes.js';


// EXPRESS APP

const app = express();


// MIDDLEWARE

// CORS
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);


// Parse JSON requests for other APIs
app.use(express.json());

// Parse URL-encoded requests
app.use(express.urlencoded({ extended: true }));

// Parse HTTP-only cookies
app.use(cookieParser());


// HEALTH CHECK

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Course Platform API is running',
  });
});


// API ROUTES

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/modules', moduleRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/cleanup-jobs', cleanupJobRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/cart', cartRoutes);


// ERROR HANDLING

app.use(notFound);
app.use(errorHandler);



// SERVER

const PORT = process.env.PORT || 5001;

const startServer = async () => {

  try {

    // Connect to MongoDB first
    await connectDB();

    // Ensure outbox collection and indexes exist
    await CleanupJob.createCollection();
    await CleanupJob.createIndexes();

    const server = app.listen(PORT, () => {

      console.log(`Server running on port ${PORT}`);

      // Start the background worker
      startS3CleanupWorker();

    });

    server.on('error', (error) => {

      if (error.code === 'EADDRINUSE') {

        console.error(
          `Port ${PORT} is already in use`
        );

        process.exit(1);
      }

      console.error(error);
      process.exit(1);

    });

  } catch (error) {

    console.error('Server startup failed:', error.message);

    process.exit(1);
  }
};

startServer();

export default app;