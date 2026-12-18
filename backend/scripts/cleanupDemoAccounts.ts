import { closeDatabase, connectToDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { cleanupDemoAccounts, type DemoCleanupMode } from '../services/demoAccountsService.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const rawMode = (process.env.DEMO_CLEANUP_MODE ?? 'deactivate').trim().toLowerCase();
  const mode: DemoCleanupMode = rawMode === 'delete' ? 'delete' : 'deactivate';

  try {
    const db = await connectToDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);
    const result = await cleanupDemoAccounts(db, mode);
    console.log(JSON.stringify(result));
  } finally {
    await closeDatabase();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Demo account cleanup failed';
  console.error(`Demo account cleanup error: ${message}`);
  process.exit(1);
});
