import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.routes.js';
import billingRoutes from './routes/billing.routes.js';
import websiteRoutes from './routes/website.routes.js';
import auditRoutes from './routes/audit.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000', credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api',
    rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false })
  );

  // Auth endpoints get their own, stricter limiter (brute-force protection).
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50 }));

  app.use('/api/auth', authRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/websites', websiteRoutes);
  app.use('/api/audits', auditRoutes);
  app.use('/api/admin', adminRoutes);

  app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'flowpilot-api' }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
