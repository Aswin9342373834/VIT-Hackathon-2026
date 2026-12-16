import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { loadEnv } from './config/env.js';

const env = loadEnv();
const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGINS.split(',').map((o) => o.trim()) }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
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

app.listen(env.PORT, () => {
  console.log(`[${env.APP_NAME}] Backend listening on port ${env.PORT}`);
});
