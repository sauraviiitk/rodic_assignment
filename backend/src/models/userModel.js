const mongoose = require('mongoose');
const crypto = require('crypto');
const { promisify } = require('util');

const scrypt = promisify(crypto.scrypt);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'User email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ['contractor', 'engineer'],
      required: true,
    },
    pushTokens: { type: [String], default: [], select: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(this.password, salt, 64);
  this.password = `scrypt$${salt}$${hash.toString('hex')}`;
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  const [algorithm, salt, storedHash] = this.password.split('$');
  if (algorithm !== 'scrypt' || !salt || !storedHash) return false;
  const candidateHash = await scrypt(candidatePassword, salt, 64);
  const expectedHash = Buffer.from(storedHash, 'hex');
  return expectedHash.length === candidateHash.length &&
    crypto.timingSafeEqual(expectedHash, candidateHash);
};

const User = mongoose.model('User', userSchema);

module.exports = User;