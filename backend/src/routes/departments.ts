import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';
import { getCollections } from '../db/collections.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { assignOfficerDepartmentSchema, createDepartmentSchema } from '../models/schemas.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function createDepartmentsRouter(env: Env): Router {
  const router = Router();
  const auth = requireAuth(env);

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      const { departments } = getCollections(getDatabase());
      const list = await departments.find({ isActive: true }).toArray();
      res.json({
        success: true,
        data: list.map((d) => ({
          id: d._id!.toHexString(),
          name: d.name,
          code: d.code,
          description: d.description,
          isActive: d.isActive,
        })),
      });
    }),
  );

  router.post(
    '/',
    auth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const input = createDepartmentSchema.parse(req.body);
      const { departments } = getCollections(getDatabase());

      const duplicate = await departments.findOne({ code: input.code });
      if (duplicate) {
        throw new AppError(409, 'Department with this code already exists');
      }

      const now = new Date();
      const inserted = await departments.insertOne({
        name: input.name,
        code: input.code,
        description: input.description,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      const id = inserted.insertedId.toHexString();
      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'DEPARTMENT_CREATED',
        resourceType: 'department',
        resourceId: id,
        metadata: { code: input.code, name: input.name },
      });

      res.status(201).json({
        success: true,
        data: {
          id,
          name: input.name,
          code: input.code,
          description: input.description,
          isActive: true,
        },
      });
    }),
  );

  router.post(
    '/assign-officer',
    auth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const input = assignOfficerDepartmentSchema.parse(req.body);
      if (!ObjectId.isValid(input.officerId)) {
        throw new AppError(400, 'Invalid officerId');
      }

      const { users, departments } = getCollections(getDatabase());
      const dept = await departments.findOne({ name: input.department });
      if (!dept) {
        throw new AppError(404, `Department '${input.department}' not found`);
      }

      const officer = await users.findOne({ _id: new ObjectId(input.officerId) });
      if (!officer || officer.role !== 'officer') {
        throw new AppError(404, 'Officer account not found');
      }

      await users.updateOne(
        { _id: officer._id },
        { $set: { department: input.department, updatedAt: new Date() } },
      );

      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'OFFICER_DEPARTMENT_ASSIGNED',
        resourceType: 'user',
        resourceId: input.officerId,
        metadata: { department: input.department },
      });

      res.json({
        success: true,
        data: {
          officerId: input.officerId,
          department: input.department,
        },
      });
    }),
  );

  return router;
}
