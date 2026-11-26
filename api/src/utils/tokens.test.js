import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha256, signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken, newJti } from './tokens.js';

process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

test('sha256 is deterministic and hex-encoded', () => {
  assert.equal(sha256('abc'), sha256('abc'));
  assert.notEqual(sha256('abc'), sha256('abd'));
  assert.match(sha256('abc'), /^[0-9a-f]{64}$/);
});

test('access token round-trips with role claim', () => {
  const user = { _id: '507f1f77bcf86cd799439011', role: 'user' };
  const token = signAccessToken(user);
  const payload = verifyAccessToken(token);
  assert.equal(payload.sub, user._id);
  assert.equal(payload.role, 'user');
});

test('refresh token round-trips with unique jti', () => {
  const user = { _id: '507f1f77bcf86cd799439011' };
  const jtiA = newJti();
  const jtiB = newJti();
  assert.notEqual(jtiA, jtiB);

  const payload = verifyRefreshToken(signRefreshToken(user, jtiA));
  assert.equal(payload.jti, jtiA);
});

test('token signed with the wrong secret is rejected', () => {
  const user = { _id: 'x', role: 'user' };
  const token = signAccessToken(user);
  const original = process.env.JWT_ACCESS_SECRET;
  process.env.JWT_ACCESS_SECRET = 'other-secret';
  assert.throws(() => verifyAccessToken(token));
  process.env.JWT_ACCESS_SECRET = original;
});
