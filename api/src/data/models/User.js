import mongoose from 'mongoose';
import { sha256 } from '../../utils/tokens.js';

const REFRESH_TTL_DAYS = 7;

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, trim: true, default: '' },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    plan: {
      type: String,
      enum: ['free', 'pro', 'business'],
      default: 'free',
      set: (v) => (typeof v === 'string' ? v.toLowerCase() : v), // normalize "Business" → "business"
    },
    isActive: { type: Boolean, default: true },

    // Revocable refresh tokens: one entry per live device/session.
    // Storing only the SHA-256 hash means a DB leak cannot mint sessions.
    refreshTokens: [
      {
        jti: { type: String, required: true },
        hash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        userAgent: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],

    // Password reset: time-limited, single-use. Only the hash is stored.
    passwordReset: {
      hash: { type: String },
      expiresAt: { type: Date },
      usedAt: { type: Date },
    },
  },
  { timestamps: true }
);

// TTL index: Mongo drops expired sessions automatically.
userSchema.index({ 'refreshTokens.expiresAt': 1 }, { expireAfterSeconds: 0 });

userSchema.methods.recordRefreshToken = function (jti, token, userAgent = '') {
  const now = Date.now();
  this.refreshTokens = this.refreshTokens.filter((t) => t.expiresAt > now);
  this.refreshTokens.push({
    jti,
    hash: sha256(token),
    expiresAt: new Date(now + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000),
    userAgent,
  });
  if (this.refreshTokens.length > 10) this.refreshTokens.shift();
};

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    email: this.email,
    name: this.name,
    role: this.role,
    plan: this.plan,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
