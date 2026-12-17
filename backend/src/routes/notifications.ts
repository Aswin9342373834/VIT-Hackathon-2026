import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import type { Env } from '../config/env.js';
import { getCollections } from '../db/collections.js';
import { requireAuth } from '../middlewares/auth.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function createNotificationsRouter(env: Env): Router {
  const router = Router();
  const auth = requireAuth(env);

  router.get(
    '/',
    auth,
    asyncHandler(async (req, res) => {
      const { notifications } = getCollections(getDatabase());
      const list = await notifications
        .find({ userId: new ObjectId(req.user!.id) })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

      res.json({
        success: true,
        data: list.map((n) => ({
          id: n._id!.toHexString(),
          complaintId: n.complaintId?.toHexString() ?? null,
          title: n.title,
          message: n.message,
          isRead: n.isRead,
          createdAt: n.createdAt,
        })),
      });
    }),
  );

  router.patch(
    '/:id/read',
    auth,
    asyncHandler(async (req, res) => {
      const notificationId = String(req.params.id);
      if (!ObjectId.isValid(notificationId)) {
        throw new AppError(400, 'Invalid notification ID');
      }

      const { notifications } = getCollections(getDatabase());
      const result = await notifications.updateOne(
        { _id: new ObjectId(notificationId), userId: new ObjectId(req.user!.id) },
        { $set: { isRead: true, updatedAt: new Date() } },
      );

      if (result.matchedCount === 0) {
        throw new AppError(404, 'Notification not found');
      }

      res.json({
        success: true,
        data: { id: notificationId, isRead: true },
      });
    }),
  );

  return router;
}
