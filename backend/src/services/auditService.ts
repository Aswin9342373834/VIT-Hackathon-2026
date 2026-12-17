import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import { getCollections } from '../db/collections.js';
import type { UserRole } from '../models/schemas.js';

export interface AuditEventInput {
  actorId?: string;
  actorRole?: UserRole;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(event: AuditEventInput): Promise<void> {
  const { auditLogs } = getCollections(getDatabase());
  const now = new Date();
  await auditLogs.insertOne({
    ...(event.actorId && ObjectId.isValid(event.actorId)
      ? { actorId: new ObjectId(event.actorId) }
      : {}),
    ...(event.actorRole ? { actorRole: event.actorRole } : {}),
    action: event.action,
    resourceType: event.resourceType,
    ...(event.resourceId ? { resourceId: event.resourceId } : {}),
    ...(event.metadata ? { metadata: event.metadata } : {}),
    createdAt: now,
    updatedAt: now,
  });
}
