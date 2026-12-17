import { Router } from 'express';
import { getDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';
import { getCollections } from '../db/collections.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import type { ComplaintDocument } from '../models/schemas.js';
import { asyncHandler } from '../utils/errors.js';

export function createAnalyticsRouter(env: Env): Router {
  const router = Router();
  const auth = requireAuth(env);

  router.get(
    '/overview',
    auth,
    requireRole('officer', 'admin'),
    asyncHandler(async (req, res) => {
      const { complaints } = getCollections(getDatabase());
      const query =
        req.user!.role === 'officer' && req.user!.department
          ? { department: req.user!.department }
          : {};

      const list: ComplaintDocument[] = await complaints.find(query).toArray();

      const byStatus: Record<string, number> = {};
      const byUrgency: Record<string, number> = {};
      const byDepartment: Record<string, number> = {};

      for (const item of list) {
        byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
        byUrgency[item.urgency] = (byUrgency[item.urgency] ?? 0) + 1;
        byDepartment[item.department] = (byDepartment[item.department] ?? 0) + 1;
      }

      res.json({
        success: true,
        data: {
          totalComplaints: list.length,
          byStatus,
          byUrgency,
          byDepartment,
        },
      });
    }),
  );

  router.get(
    '/audit-logs',
    auth,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const { auditLogs } = getCollections(getDatabase());
      const logs = await auditLogs.find({}).sort({ createdAt: -1 }).limit(100).toArray();

      res.json({
        success: true,
        data: logs.map((l) => ({
          id: l._id!.toHexString(),
          actorId: l.actorId?.toHexString() ?? null,
          actorRole: l.actorRole ?? null,
          action: l.action,
          resourceType: l.resourceType,
          resourceId: l.resourceId ?? null,
          metadata: l.metadata ?? null,
          createdAt: l.createdAt,
        })),
      });
    }),
  );

  return router;
}
