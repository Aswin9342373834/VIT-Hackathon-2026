import http from 'node:http';
import { createApp } from './app.js';
import { closeDatabase, connectToDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { ensureDatabaseIndexes } from './db/collections.js';
import { closeRealtimeServer, initRealtimeServer } from './services/realtimeService.js';
import { seedDefaultDepartments } from './services/seedService.js';

const env = loadEnv();
const app = createApp(env);
const server = http.createServer(app);
initRealtimeServer(server, env);

server.listen(env.PORT, () => {
  console.log(`[${env.APP_NAME}] Backend listening on port ${env.PORT}`);
});

void connectToDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME)
  .then(async (db) => {
    await ensureDatabaseIndexes(db);
    await seedDefaultDepartments(db);
    console.log(`[${env.APP_NAME}] Connected to MongoDB database: ${db.databaseName}`);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    console.error(`[${env.APP_NAME}] Initial MongoDB connection failed: ${message}`);
  });

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`[${env.APP_NAME}] Received ${signal}, shutting down gracefully...`);

  await closeRealtimeServer();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });

  await closeDatabase();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
