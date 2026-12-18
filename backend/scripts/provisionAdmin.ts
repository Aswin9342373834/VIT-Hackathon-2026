import { closeDatabase, connectToDatabase } from '../src/config/database.js';
import { loadEnv } from '../src/config/env.js';
import { ensureDatabaseIndexes } from '../src/db/collections.js';
import { provisionInitialAdmin } from '../src/services/adminProvisionService.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME;

  if (!adminEmail || !adminPassword) {
    console.error(
      'Missing ADMIN_EMAIL or ADMIN_PASSWORD in environment. Configure them in backend/.env or shell environment before running.',
    );
    process.exit(1);
  }

  try {
    const db = await connectToDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);
    await ensureDatabaseIndexes(db);

    const result = await provisionInitialAdmin(db, {
      name: adminName,
      email: adminEmail,
      password: adminPassword,
    });

    console.log(
      JSON.stringify({
        status: result.status,
        email: result.email,
        userId: result.userId ?? null,
        message: result.message,
      }),
    );
  } finally {
    await closeDatabase();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Admin provisioning failed';
  console.error(`Admin provisioning error: ${message}`);
  process.exit(1);
});
