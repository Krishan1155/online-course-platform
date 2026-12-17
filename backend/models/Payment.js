import mongoose from 'mongoose';

// Payment item schema
const paymentItemSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },

    title: {
      type: String,
      required: true,
    },

    amountInPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be an integer in paise',
      },
    },
  },
  { _id: false }
);

// Payment schema
const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // Backward compatibility with old payments
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: function () {
        return !this.items?.length;
      },
    },

    // Purchased courses
    items: {
      type: [paymentItemSchema],
      default: [],
    },

    paymentType: {
      type: String,
      enum: ['single', 'cart'],
      default: 'single',
    },

    // Amount in rupees
    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    // Exact amount sent to Razorpay
    amountInPaise: {
      type: Number,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be an integer in paise',
      },
    },

    currency: {
      type: String,
      default: 'INR',
    },

    // Razorpay details
    razorpayOrderId: {
      type: String,
      required: true,
    },

    razorpayPaymentId: {
      type: String,
    },

    // Payment status
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
    },

    paidAt: {
      type: Date,
      default: null,
    },

    // Enrollment status
    fulfillmentStatus: {
      type: String,
      enum: [
        'pending',
        'completed',
        'failed',
        'requires_review',
      ],
      default: 'pending',
    },

    fulfilledAt: {
      type: Date,
      default: null,
    },

    lastFulfillmentError: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate Razorpay orders
paymentSchema.index(
  { razorpayOrderId: 1 },
  { unique: true }
);

// Prevent reuse of Razorpay payment IDs
paymentSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      razorpayPaymentId: { $type: 'string' },
    },
  }
);

// Student payment history
paymentSchema.index({
  user: 1,
  createdAt: -1,
});

// Admin payment and revenue queries
paymentSchema.index({
  status: 1,
  createdAt: -1,
});

// Admin payment date filtering
paymentSchema.index({
  status: 1,
  paidAt: -1,
  _id: -1,
});

const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;