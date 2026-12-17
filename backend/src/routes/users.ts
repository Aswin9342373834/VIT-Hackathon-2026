import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';
import { getCollections } from '../db/collections.js';
import { requireAuth, requireRole } from '../middlewares/auth.js';
import { createOfficerSchema, updateProfileSchema } from '../models/schemas.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function createUsersRouter(env: Env): Router {
  const router = Router();
  const auth = requireAuth(env);

  router.patch(
    '/profile',
    auth,
    asyncHandler(async (req, res) => {
      const input = updateProfileSchema.parse(req.body);
      const { users } = getCollections(getDatabase());
      const userId = new ObjectId(req.user!.id);

      await users.updateOne(
        { _id: userId },
        {
          $set: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
            updatedAt: new Date(),
          },
        },
      );

      const updated = await users.findOne({ _id: userId });
      if (!updated) {
        throw new AppError(404, 'User not found');
      }

      res.json({
        success: true,
        data: {
          id: updated._id!.toHexString(),
          name: updated.name,
          email: updated.email,
          role: updated.role,
          department: updated.department ?? null,
          phone: updated.phone ?? null,
        },
      });
    }),
  );

  router.get(
    '/',
    auth,
    requireRole('admin'),
    asyncHandler(async (_req, res) => {
      const { users } = getCollections(getDatabase());
      const list = await users.find({}).toArray();

      res.json({
        success: true,
        data: list.map((u) => ({
          id: u._id!.toHexString(),
          name: u.name,
          email: u.email,
          role: u.role,
          department: u.department ?? null,
          phone: u.phone ?? null,
          isActive: u.isActive,
          createdAt: u.createdAt,
        })),
      });
    }),
  );

  router.post(
    '/officers',
    auth,
    requireRole('admin'),
    asyncHandler(async (req, res) => {
      const input = createOfficerSchema.parse(req.body);
      const { users, departments } = getCollections(getDatabase());

      const existing = await users.findOne({ email: input.email });
      if (existing) {
        throw new AppError(409, 'An account with this email already exists');
      }

      const dept = await departments.findOne({ name: input.department });
      if (!dept) {
        throw new AppError(400, `Department '${input.department}' does not exist`);
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const now = new Date();
      const inserted = await users.insertOne({
        name: input.name,
        email: input.email,
        passwordHash,
        role: 'officer',
        department: input.department,
        ...(input.phone ? { phone: input.phone } : {}),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      const officerId = inserted.insertedId.toHexString();
      await recordAuditLog({
        actorId: req.user!.id,
        actorRole: req.user!.role,
        action: 'OFFICER_CREATED',
        resourceType: 'user',
        resourceId: officerId,
        metadata: { department: input.department },
      });

      res.status(201).json({
        success: true,
        data: {
          id: officerId,
          name: input.name,
          email: input.email,
          role: 'officer',
          department: input.department,
        },
      });
    }),
  );

  return router;
}
