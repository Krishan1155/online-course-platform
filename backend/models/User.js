import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },

    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    verificationToken: String,

    verificationTokenExpire: {
      type: Date,
      expires: 0,
    },

    resetPasswordToken: String,

    resetPasswordExpire: Date,

    avatar: {
      type: String,
      default: '',
    },

    preferredLanguage: {
      type: String,
      enum: ['en', 'hi', 'fr'],
      default: 'en',
    },

    hasPassword: {
      type: Boolean,
      default: true,
    },

    passwordSetupNonce: {
  type: String,
  select: false,
},

passwordSetupNonceExpire: {
  type: Date,
  select: false,
},
  },

  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.set('optimisticConcurrency', true);

const User = mongoose.model('User', userSchema);

export default User;