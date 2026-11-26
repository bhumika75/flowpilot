import { randomUUID, createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: env.accessTokenTtl }
  );
}

// Refresh tokens carry a jti so every issued token is individually revocable.
export function signRefreshToken(user, jti) {
  return jwt.sign({ sub: user._id.toString(), jti }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.refreshTokenTtlDays}d`,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

export function newJti() {
  return randomUUID();
}
