import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Env } from './config/env.js';
import { apiLimiter } from './middlewares/rateLimit.js';
import { createAnalyticsRouter } from './routes/analytics.js';
import { createAuthRouter } from './routes/auth.js';
import { createComplaintsRouter } from './routes/complaints.js';
import { createDepartmentsRouter } from './routes/departments.js';
import { createHealthRouter } from './routes/health.js';
import { createNotificationsRouter } from './routes/notifications.js';
import { createUsersRouter } from './routes/users.js';
import { errorHandler, notFoundHandler } from './utils/errors.js';
import { requestLogger } from './utils/logger.js';

export function createApp(env: Env): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(',').map((o) => o.trim()) }));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);
  app.use('/api', apiLimiter);

  app.use('/api/health', createHealthRouter(env));
  app.use('/api/v1/auth', createAuthRouter(env));
  app.use('/api/v1/users', createUsersRouter(env));
  app.use('/api/v1/departments', createDepartmentsRouter(env));
  app.use('/api/v1/complaints', createComplaintsRouter(env));
  app.use('/api/v1/notifications', createNotificationsRouter(env));
  app.use('/api/v1/analytics', createAnalyticsRouter(env));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
