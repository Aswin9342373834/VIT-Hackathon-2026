import { closeDatabase, connectToDatabase } from '../config/database.js';
import { loadEnv } from '../config/env.js';
import { ensureDatabaseIndexes } from '../db/collections.js';
import { provisionInitialOfficer } from '../services/officerProvisionService.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const officerEmail = process.env.OFFICER_EMAIL;
  const officerPassword = process.env.OFFICER_PASSWORD;
  const officerName = process.env.OFFICER_NAME;
  const officerDepartment = process.env.OFFICER_DEPARTMENT;

  if (!officerEmail || !officerPassword) {
    console.error(
      'Missing OFFICER_EMAIL or OFFICER_PASSWORD in environment. Configure them in GitHub Secrets or backend/.env before running.',
    );
    process.exit(1);
  }

  try {
    const db = await connectToDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);
    await ensureDatabaseIndexes(db);

    const result = await provisionInitialOfficer(db, {
      name: officerName,
      email: officerEmail,
      password: officerPassword,
      department: officerDepartment,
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
  const message = error instanceof Error ? error.message : 'Officer provisioning failed';
  console.error(`Officer provisioning error: ${message}`);
  process.exit(1);
});
