import { closeDatabase, connectToDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { ensureDatabaseIndexes } from '../db/collections.js';
import { provisionDemoAccounts } from '../services/demoAccountsService.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
  const officerPassword = process.env.DEMO_OFFICER_PASSWORD;
  const officerDepartment = process.env.DEMO_OFFICER_DEPARTMENT;

  if (!adminPassword || !officerPassword) {
    console.error(
      'Missing DEMO_ADMIN_PASSWORD or DEMO_OFFICER_PASSWORD in environment. Configure them in GitHub Secrets before running.',
    );
    process.exit(1);
  }

  try {
    const db = await connectToDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);
    await ensureDatabaseIndexes(db);

    const result = await provisionDemoAccounts(db, {
      adminPassword,
      officerPassword,
      officerDepartment,
    });

    console.log(
      JSON.stringify({
        admin: {
          status: result.admin.status,
          email: result.admin.email,
          userId: result.admin.userId ?? null,
          message: result.admin.message,
        },
        officer: {
          status: result.officer.status,
          email: result.officer.email,
          userId: result.officer.userId ?? null,
          message: result.officer.message,
        },
      }),
    );
  } finally {
    await closeDatabase();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Demo account provisioning failed';
  console.error(`Demo account provisioning error: ${message}`);
  process.exit(1);
});
