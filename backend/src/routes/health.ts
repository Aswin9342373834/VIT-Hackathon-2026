import { Router } from 'express';
import { pingDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';

export function createHealthRouter(env: Env): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({
      success: true,
      data: {
        service: 'backend',
        appName: env.APP_NAME,
        domain: env.APP_DOMAIN,
        status: 'ok',
      },
    });
  });

  router.get('/database', async (_req, res) => {
    const result = await pingDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);

    if (!result.ok) {
      res.status(503).json({
        success: false,
        data: {
          service: 'database',
          database: result.database,
          status: 'disconnected',
        },
        error: result.error ?? 'Database connectivity check failed',
      });
      return;
    }

    res.json({
      success: true,
      data: {
        service: 'database',
        database: result.database,
        status: 'ok',
        latencyMs: result.latencyMs,
      },
    });
  });

  return router;
}
