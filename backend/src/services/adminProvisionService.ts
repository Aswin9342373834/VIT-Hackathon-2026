import bcrypt from 'bcryptjs';
import type { Db } from 'mongodb';
import { z } from 'zod';
import { getCollections } from '../db/collections.js';

const provisionAdminInputSchema = z.object({
  name: z.string().trim().min(2).max(100).default('Platform Administrator'),
  email: z.string().trim().email('Valid ADMIN_EMAIL is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters')
    .max(128, 'ADMIN_PASSWORD must not exceed 128 characters'),
});

export interface ProvisionAdminResult {
  status: 'created' | 'already_exists' | 'skipped';
  userId?: string;
  email: string;
  message: string;
}

/**
 * Safely provisions a single initial administrator account without exposing credentials.
 * Safe to rerun: skips creation if the email or an active admin account already exists.
 */
export async function provisionInitialAdmin(
  db: Db,
  input: { name?: string; email?: string; password?: string },
): Promise<ProvisionAdminResult> {
  const parsed = provisionAdminInputSchema.parse({
    name: input.name?.trim() || 'Platform Administrator',
    email: input.email ?? '',
    password: input.password ?? '',
  });

  const { users, auditLogs } = getCollections(db);

  const existingByEmail = await users.findOne({ email: parsed.email });
  if (existingByEmail) {
    return {
      status: 'already_exists',
      userId: existingByEmail._id?.toHexString(),
      email: parsed.email,
      message:
        existingByEmail.role === 'admin'
          ? 'Admin account already exists for this email; no changes made.'
          : 'An account already exists for this email with a different role; skipped.',
    };
  }

  const existingAdmin = await users.findOne({ role: 'admin' });
  if (existingAdmin) {
    return {
      status: 'skipped',
      userId: existingAdmin._id?.toHexString(),
      email: parsed.email,
      message: 'An administrator account already exists; duplicate admin creation prevented.',
    };
  }

  const passwordHash = await bcrypt.hash(parsed.password, 10);
  const now = new Date();

  const insertResult = await users.insertOne({
    name: parsed.name,
    email: parsed.email,
    passwordHash,
    role: 'admin',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  const userId = insertResult.insertedId.toHexString();

  await auditLogs.insertOne({
    actorId: insertResult.insertedId,
    actorRole: 'admin',
    action: 'ADMIN_PROVISIONED',
    resourceType: 'user',
    resourceId: userId,
    metadata: {
      source: 'admin_provisioning_script',
    },
    createdAt: now,
    updatedAt: now,
  });

  return {
    status: 'created',
    userId,
    email: parsed.email,
    message: 'Initial administrator account provisioned successfully.',
  };
}
