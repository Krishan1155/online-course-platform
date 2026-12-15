import mongoose from 'mongoose';

const cartSchema = new mongoose.Schema(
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

// Prevent duplicate cart items
cartSchema.index(
  { user: 1, course: 1 },
  { unique: true }
);

// Efficient course deletion cleanup
cartSchema.index({ course: 1 });

const Cart = mongoose.model('Cart', cartSchema);

export default Cart;