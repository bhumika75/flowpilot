import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { User } from '../data/models/User.js';
import { ApiError } from '../middleware/error.js';
import {
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  newJti,
} from '../utils/tokens.js';

const RESET_TTL_MS = 30 * 60 * 1000;
const SALT_ROUNDS = 12;

async function issueSession(user, userAgent) {
  const jti = newJti();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, jti);
  user.recordRefreshToken(jti, refreshToken, userAgent);
  await user.save(); // persist the jti so future refreshes can find it
  return { accessToken, refreshToken };
}

export async function signup({ email, password, name }, userAgent = '') {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ email, passwordHash, name });
  return { user: user.toSafeJSON(), ...(await issueSession(user, userAgent)) };
}

export async function login({ email, password }, userAgent = '') {
  const user = await User.findOne({ email: email.toLowerCase() });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new ApiError(401, 'Invalid email or password');
  if (!user.isActive) throw new ApiError(403, 'This account has been disabled by an administrator');

  return { user: user.toSafeJSON(), ...(await issueSession(user, userAgent)) };
}

export async function refresh(token, userAgent = '') {
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new ApiError(401, 'Invalid session');

  const entry = user.refreshTokens.find((t) => t.jti === payload.jti);
  if (!entry || entry.hash !== sha256(token)) {
    // Reuse detection: this jti was already rotated or revoked. Assume theft
    // and kill every live session for the account.
    user.refreshTokens = [];
    await user.save();
    throw new ApiError(401, 'Refresh token reuse detected - all sessions revoked');
  }

  // Rotation: consume the old token, issue a fresh pair.
  // (issueSession persists the new jti, which also saves the removal above.)
  user.refreshTokens = user.refreshTokens.filter((t) => t.jti !== payload.jti);
  const session = await issueSession(user, userAgent);
  return { user: user.toSafeJSON(), ...session };
}

export async function logout(token) {
  if (!token) return { ok: true };
  try {
    const payload = verifyRefreshToken(token);
    const user = await User.findById(payload.sub);
    if (user) {
      user.refreshTokens = user.refreshTokens.filter((t) => t.jti !== payload.jti);
      await user.save();
    }
  } catch {
    // Already invalid/expired: logging out must never fail.
  }
  return { ok: true };
}

export async function logoutAll(userId) {
  await User.updateOne({ _id: userId }, { $set: { refreshTokens: [] } });
  return { ok: true };
}

export async function forgotPassword(email) {
  const user = await User.findOne({ email: (email || '').toLowerCase() });
  // Do not reveal whether the account exists.
  if (!user) return { ok: true };

  const token = randomBytes(32).toString('hex');
  user.passwordReset = {
    hash: sha256(token),
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
    usedAt: null,
  };
  await user.save();

  const resetUrl = `${process.env.CORS_ORIGIN || 'http://localhost:3000'}/reset-password?token=${token}`;
  // MOCKED EMAIL (documented in DECISIONS.md): print instead of sending.
  console.log(`[email:mock] password reset for ${user.email}\n  → ${resetUrl}`);
  return { ok: true };
}

export async function resetPassword({ token, password }) {
  const user = await User.findOne({ 'passwordReset.hash': sha256(token || '') });
  const r = user?.passwordReset;
  if (!r || r.usedAt || !r.expiresAt || r.expiresAt < new Date()) {
    throw new ApiError(400, 'This reset link is invalid or has expired');
  }

  user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  user.passwordReset = { hash: null, expiresAt: null, usedAt: new Date() };
  user.refreshTokens = []; // force logout everywhere after a password change
  await user.save();
  return { ok: true };
}
