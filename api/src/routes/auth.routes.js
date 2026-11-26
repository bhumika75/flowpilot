import { Router } from 'express';
import { z } from 'zod';
import * as authService from '../services/auth.service.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { User } from '../data/models/User.js';

const router = Router();

const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const signupSchema = credentialsSchema.extend({
  name: z.string().trim().min(1).max(80).optional().default(''),
});

function sessionCookieless(res, refreshToken, maxAgeMs) {
  // Refresh token is returned in the body; the client stores it and sends it
  // to /refresh. (In DECISIONS.md: sameSite=strict httpOnly cookie is the
  // production hardening we note as a known gap for the SPA cross-port setup.)
  res.set('X-Refresh-Max-Age', String(maxAgeMs));
  return refreshToken;
}

router.post('/signup', async (req, res, next) => {
  try {
    const body = signupSchema.parse(req.body);
    const result = await authService.signup(body, req.headers['user-agent'] || '');
    res.status(201).json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: sessionCookieless(res, result.refreshToken, 7 * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = credentialsSchema.parse(req.body);
    const result = await authService.login(body, req.headers['user-agent'] || '');
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: sessionCookieless(res, result.refreshToken, 7 * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = z.object({ refreshToken: z.string().min(1) }).parse(req.body);
    const result = await authService.refresh(refreshToken, req.headers['user-agent'] || '');
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: sessionCookieless(res, result.refreshToken, 7 * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const { refreshToken } = z.object({ refreshToken: z.string().optional() }).parse(req.body ?? {});
    res.json(await authService.logout(refreshToken));
  } catch (err) {
    next(err);
  }
});

router.post('/logout-all', requireAuth, async (req, res, next) => {
  try {
    res.json(await authService.logoutAll(req.user._id));
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    res.json(await authService.forgotPassword(email));
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const body = z
      .object({ token: z.string().min(1), password: z.string().min(8).max(128) })
      .parse(req.body);
    res.json(await authService.resetPassword(body));
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// --- Admin ---
router.get('/admin/users', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const users = await User.find()
      .select('email name role isActive createdAt')
      .sort({ createdAt: -1 })
      .limit(200);
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id/disable', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false, refreshTokens: [] },
      { new: true }
    ).select('email name role isActive');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
