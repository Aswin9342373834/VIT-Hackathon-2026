import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';
import { getCollections } from '../db/collections.js';
import { requireAuth, signAccessToken } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimit.js';
import { forgotPasswordSchema, loginSchema, registerSchema } from '../models/schemas.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function createAuthRouter(env: Env): Router {
  const router = Router();

  router.post(
    '/register',
    authLimiter,
    asyncHandler(async (req, res) => {
      const input = registerSchema.parse(req.body);
      const { users } = getCollections(getDatabase());

      const existing = await users.findOne({ email: input.email });
      if (existing) {
        throw new AppError(409, 'An account with this email already exists');
      }

      const passwordHash = await bcrypt.hash(input.password, 10);
      const now = new Date();

      const insertResult = await users.insertOne({
        name: input.name,
        email: input.email,
        passwordHash,
        // Never allow public registration to self-assign officer/admin roles
        role: 'citizen',
        ...(input.phone ? { phone: input.phone } : {}),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      const userId = insertResult.insertedId.toHexString();
      const token = signAccessToken(
        { id: userId, email: input.email, role: 'citizen' },
        env,
      );

      await recordAuditLog({
        actorId: userId,
        actorRole: 'citizen',
        action: 'AUTH_REGISTER',
        resourceType: 'user',
        resourceId: userId,
      });

      res.status(201).json({
        success: true,
        data: {
          token,
          user: {
            id: userId,
            name: input.name,
            email: input.email,
            role: 'citizen',
            phone: input.phone ?? null,
          },
        },
      });
    }),
  );

  router.post(
    '/login',
    authLimiter,
    asyncHandler(async (req, res) => {
      const input = loginSchema.parse(req.body);
      const { users } = getCollections(getDatabase());

      const user = await users.findOne({ email: input.email });
      if (!user || !user.isActive) {
        throw new AppError(401, 'Invalid email or password');
      }

      const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
      if (!passwordMatches) {
        throw new AppError(401, 'Invalid email or password');
      }

      const userId = user._id!.toHexString();
      const token = signAccessToken(
        {
          id: userId,
          email: user.email,
          role: user.role,
          ...(user.department ? { department: user.department } : {}),
        },
        env,
      );

      await recordAuditLog({
        actorId: userId,
        actorRole: user.role,
        action: 'AUTH_LOGIN',
        resourceType: 'user',
        resourceId: userId,
      });

      res.json({
        success: true,
        data: {
          token,
          user: {
            id: userId,
            name: user.name,
            email: user.email,
            role: user.role,
            department: user.department ?? null,
            phone: user.phone ?? null,
          },
        },
      });
    }),
  );

  router.post(
    '/forgot-password',
    authLimiter,
    asyncHandler(async (req, res) => {
      const input = forgotPasswordSchema.parse(req.body);
      const { users } = getCollections(getDatabase());
      const user = await users.findOne({ email: input.email });

      if (user && user.isActive) {
        const rawResetToken = crypto.randomBytes(32).toString('hex');
        const resetTokenHash = crypto.createHash('sha256').update(rawResetToken).digest('hex');
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await users.updateOne(
          { _id: user._id },
          {
            $set: {
              passwordResetTokenHash: resetTokenHash,
              passwordResetExpiresAt: expiresAt,
              updatedAt: new Date(),
            },
          },
        );

        await recordAuditLog({
          actorId: user._id!.toHexString(),
          actorRole: user.role,
          action: 'AUTH_FORGOT_PASSWORD_REQUEST',
          resourceType: 'user',
          resourceId: user._id!.toHexString(),
        });
      }

      res.json({
        success: true,
        data: {
          message:
            'If an account exists for that email, password reset instructions have been issued.',
        },
      });
    }),
  );

  router.get(
    '/me',
    requireAuth(env),
    asyncHandler(async (req, res) => {
      const { users } = getCollections(getDatabase());
      const user = await users.findOne({ _id: new ObjectId(req.user!.id) });
      if (!user) {
        throw new AppError(404, 'User not found');
      }

      res.json({
        success: true,
        data: {
          id: user._id!.toHexString(),
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department ?? null,
          phone: user.phone ?? null,
          isActive: user.isActive,
          createdAt: user.createdAt,
        },
      });
    }),
  );

  return router;
}
