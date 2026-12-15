import mongoose from 'mongoose';

const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate wishlist items
wishlistSchema.index(
  { user: 1, course: 1 },
  { unique: true }
);

// Efficient course deletion cleanup
wishlistSchema.index({ course: 1 });

const Wishlist = mongoose.model(
  'Wishlist',
  wishlistSchema
);

export default Wishlist;