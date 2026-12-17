import { Db } from 'mongodb';
import { getCollections } from '../db/collections.js';
import { DEFAULT_DEPARTMENTS } from '../models/schemas.js';

export async function seedDefaultDepartments(db: Db): Promise<void> {
  const { departments } = getCollections(db);
  const now = new Date();

  for (const dept of DEFAULT_DEPARTMENTS) {
    const existing = await departments.findOne({ code: dept.code });
    if (!existing) {
      await departments.insertOne({
        name: dept.name,
        code: dept.code,
        description: dept.description,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}
