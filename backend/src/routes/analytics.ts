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
      const { complaints, users } = getCollections(getDatabase());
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

      let usersByRole: Record<string, number> | undefined;
      let officerWorkload: Array<{
        id: string;
        name: string;
        email: string;
        department: string | null;
        assigned: number;
        pending: number;
        inProgress: number;
        resolved: number;
      }> | undefined;

      if (req.user!.role === 'admin') {
        const allUsers = await users.find({}).toArray();
        usersByRole = {
          citizen: allUsers.filter((u) => u.role === 'citizen').length,
          officer: allUsers.filter((u) => u.role === 'officer').length,
          admin: allUsers.filter((u) => u.role === 'admin').length,
          total: allUsers.length,
        };

        const officers = allUsers.filter((u) => u.role === 'officer');
        officerWorkload = officers.map((off) => {
          const offId = off._id!.toHexString();
          const mine = list.filter((c) => c.assignedOfficerId?.toHexString() === offId);
          return {
            id: offId,
            name: off.name,
            email: off.email,
            department: off.department ?? null,
            assigned: mine.length,
            pending: mine.filter((c) => c.status === 'Submitted' || c.status === 'In Review' || c.status === 'Assigned').length,
            inProgress: mine.filter((c) => c.status === 'In Progress').length,
            resolved: mine.filter((c) => c.status === 'Resolved' || c.status === 'Closed').length,
          };
        });
      }

      res.json({
        success: true,
        data: {
          totalComplaints: list.length,
          byStatus,
          byUrgency,
          byDepartment,
          ...(usersByRole ? { usersByRole } : {}),
          ...(officerWorkload ? { officerWorkload } : {}),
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
