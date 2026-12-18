import bcrypt from 'bcryptjs';
import type { Db } from 'mongodb';
import { z } from 'zod';
import { getCollections } from '../db/collections.js';

const provisionOfficerInputSchema = z.object({
  name: z.string().trim().min(2).max(100).default('Department Officer'),
  email: z.string().trim().email('Valid OFFICER_EMAIL is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'OFFICER_PASSWORD must be at least 8 characters')
    .max(128, 'OFFICER_PASSWORD must not exceed 128 characters'),
  department: z.string().trim().min(2).max(60).optional(),
});

export interface ProvisionOfficerResult {
  status: 'created' | 'already_exists';
  userId?: string;
  email: string;
  message: string;
}

/**
 * Safely provisions an initial officer account without exposing credentials.
 * Safe to rerun: skips creation if an account with the email already exists.
 */
export async function provisionInitialOfficer(
  db: Db,
  input: { name?: string; email?: string; password?: string; department?: string },
): Promise<ProvisionOfficerResult> {
  const parsed = provisionOfficerInputSchema.parse({
    name: input.name?.trim() || 'Department Officer',
    email: input.email ?? '',
    password: input.password ?? '',
    ...(input.department?.trim() ? { department: input.department.trim() } : {}),
  });

  const { users, auditLogs } = getCollections(db);

  const existingByEmail = await users.findOne({ email: parsed.email });
  if (existingByEmail) {
    return {
      status: 'already_exists',
      userId: existingByEmail._id?.toHexString(),
      email: parsed.email,
      message: 'An account already exists for this email; no changes made.',
    };
  }

  const passwordHash = await bcrypt.hash(parsed.password, 10);
  const now = new Date();

  const insertResult = await users.insertOne({
    name: parsed.name,
    email: parsed.email,
    passwordHash,
    role: 'officer',
    ...(parsed.department ? { department: parsed.department } : {}),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  const userId = insertResult.insertedId.toHexString();

  await auditLogs.insertOne({
    actorId: insertResult.insertedId,
    actorRole: 'officer',
    action: 'OFFICER_PROVISIONED',
    resourceType: 'user',
    resourceId: userId,
    metadata: {
      source: 'officer_provisioning_script',
      ...(parsed.department ? { department: parsed.department } : {}),
    },
    createdAt: now,
    updatedAt: now,
  });

  return {
    status: 'created',
    userId,
    email: parsed.email,
    message: 'Initial officer account provisioned successfully.',
  };
}
