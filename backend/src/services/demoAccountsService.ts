import type { Db } from 'mongodb';
import { getCollections } from '../db/collections.js';
import { provisionInitialAdmin, type ProvisionAdminResult } from './adminProvisionService.js';
import { provisionInitialOfficer, type ProvisionOfficerResult } from './officerProvisionService.js';

export const DEMO_ADMIN_EMAIL = 'admin.demo@janasetu.test';
export const DEMO_OFFICER_EMAIL = 'officer.demo@janasetu.test';
export const DEMO_ACCOUNT_EMAILS = [DEMO_ADMIN_EMAIL, DEMO_OFFICER_EMAIL] as const;

export type DemoCleanupMode = 'deactivate' | 'delete';

export interface ProvisionDemoAccountsResult {
  admin: ProvisionAdminResult;
  officer: ProvisionOfficerResult;
}

export interface CleanupDemoAccountsResult {
  mode: DemoCleanupMode;
  affectedCount: number;
  emails: string[];
}

/**
 * Provisions controlled hackathon demonstration accounts by reusing the existing
 * admin and officer provisioning services (validation, bcrypt hashing, duplicate
 * protection, and audit logging). Never modifies existing production accounts.
 */
export async function provisionDemoAccounts(
  db: Db,
  input: {
    adminPassword?: string;
    officerPassword?: string;
    officerDepartment?: string;
  },
): Promise<ProvisionDemoAccountsResult> {
  const admin = await provisionInitialAdmin(db, {
    name: 'Hackathon Demo Admin',
    email: DEMO_ADMIN_EMAIL,
    password: input.adminPassword,
  });

  const officer = await provisionInitialOfficer(db, {
    name: 'Hackathon Demo Officer',
    email: DEMO_OFFICER_EMAIL,
    password: input.officerPassword,
    department: input.officerDepartment?.trim() || 'Water',
  });

  return { admin, officer };
}

/**
 * Deactivates or removes ONLY the exact controlled hackathon demo accounts.
 * Never modifies or deletes any other user records.
 */
export async function cleanupDemoAccounts(
  db: Db,
  mode: DemoCleanupMode = 'deactivate',
): Promise<CleanupDemoAccountsResult> {
  const { users, auditLogs } = getCollections(db);
  const now = new Date();

  const targets = [];
  for (const email of DEMO_ACCOUNT_EMAILS) {
    const found = await users.findOne({ email });
    if (found) {
      targets.push(found);
    }
  }

  let affectedCount = 0;
  for (const target of targets) {
    if (!target._id) continue;
    if (mode === 'delete') {
      const res = await users.deleteOne({ _id: target._id });
      affectedCount += res.deletedCount;
    } else {
      const res = await users.updateOne(
        { _id: target._id },
        { $set: { isActive: false, updatedAt: now } },
      );
      affectedCount += res.modifiedCount;
    }
  }

  if (targets.length > 0 && targets[0]._id) {
    await auditLogs.insertOne({
      actorId: targets[0]._id,
      actorRole: 'admin',
      action: 'DEMO_ACCOUNTS_CLEANED_UP',
      resourceType: 'user',
      resourceId: targets.map((t) => t.email).join(','),
      metadata: {
        mode,
        affectedCount,
        emails: targets.map((t) => t.email),
      },
      createdAt: now,
      updatedAt: now,
    });
  }

  return {
    mode,
    affectedCount,
    emails: targets.map((t) => t.email),
  };
}
