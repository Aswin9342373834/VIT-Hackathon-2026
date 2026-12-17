import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database.js';
import { getCollections } from '../db/collections.js';

export async function createNotification(input: {
  userId: ObjectId;
  complaintId?: ObjectId;
  title: string;
  message: string;
}): Promise<void> {
  const { notifications } = getCollections(getDatabase());
  const now = new Date();
  await notifications.insertOne({
    userId: input.userId,
    ...(input.complaintId ? { complaintId: input.complaintId } : {}),
    title: input.title,
    message: input.message,
    isRead: false,
    createdAt: now,
    updatedAt: now,
  });
}
