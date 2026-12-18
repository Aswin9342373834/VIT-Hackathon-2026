import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { GridFSBucket, ObjectId, type Db } from 'mongodb';
import { getDatabase } from '../config/database.js';

const BUCKET_NAME = 'evidence_files';

function isNativeMongoDb(db: Db): boolean {
  return typeof (db as unknown as { command?: unknown }).command === 'function';
}

export async function saveEvidenceFile(params: {
  buffer: Buffer;
  filename: string;
  originalName: string;
  mimeType: string;
  metadata?: Record<string, unknown>;
}): Promise<ObjectId> {
  const db = getDatabase();

  if (isNativeMongoDb(db)) {
    const bucket = new GridFSBucket(db, { bucketName: BUCKET_NAME });
    return new Promise<ObjectId>((resolve, reject) => {
      const uploadStream = bucket.openUploadStream(params.filename, {
        metadata: {
          originalName: params.originalName,
          mimeType: params.mimeType,
          ...(params.metadata ?? {}),
        },
      });
      uploadStream.on('error', reject);
      uploadStream.on('finish', () => resolve(uploadStream.id as ObjectId));
      Readable.from(params.buffer).pipe(uploadStream);
    });
  }

  // Lightweight collection fallback for InMemoryDb unit tests
  const fileId = new ObjectId();
  await db.collection(`${BUCKET_NAME}.files`).insertOne({
    _id: fileId,
    filename: params.filename,
    length: params.buffer.length,
    uploadDate: new Date(),
    metadata: {
      originalName: params.originalName,
      mimeType: params.mimeType,
      ...(params.metadata ?? {}),
    },
  });
  await db.collection(`${BUCKET_NAME}.chunks`).insertOne({
    files_id: fileId,
    n: 0,
    data: params.buffer.toString('base64'),
  });
  return fileId;
}

export async function readEvidenceBuffer(
  filename: string,
  gridfsFileId?: ObjectId,
): Promise<Buffer | null> {
  const db = getDatabase();
  const safeName = path.basename(filename);

  if (isNativeMongoDb(db)) {
    const bucket = new GridFSBucket(db, { bucketName: BUCKET_NAME });
    const fileDoc = gridfsFileId
      ? await db.collection(`${BUCKET_NAME}.files`).findOne({ _id: gridfsFileId })
      : await db.collection(`${BUCKET_NAME}.files`).findOne({ filename: safeName });

    if (fileDoc?._id) {
      return new Promise<Buffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        const stream = bucket.openDownloadStream(fileDoc._id as ObjectId);
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('error', reject);
        stream.on('end', () => resolve(Buffer.concat(chunks)));
      });
    }
  } else {
    const fileDoc = gridfsFileId
      ? await db.collection(`${BUCKET_NAME}.files`).findOne({ _id: gridfsFileId })
      : await db.collection(`${BUCKET_NAME}.files`).findOne({ filename: safeName });

    if (fileDoc?._id) {
      const chunkDoc = await db
        .collection(`${BUCKET_NAME}.chunks`)
        .findOne({ files_id: fileDoc._id as ObjectId });
      if (chunkDoc && typeof chunkDoc['data'] === 'string') {
        return Buffer.from(chunkDoc['data'], 'base64');
      }
    }
  }

  // Backward-compatible fallback for any legacy local-disk files
  const legacyPath = path.resolve(__dirname, '../../uploads', safeName);
  if (existsSync(legacyPath)) {
    return readFileSync(legacyPath);
  }
  return null;
}

export async function deleteEvidenceFile(
  filename: string,
  gridfsFileId?: ObjectId,
): Promise<void> {
  const db = getDatabase();
  const safeName = path.basename(filename);

  if (isNativeMongoDb(db)) {
    const bucket = new GridFSBucket(db, { bucketName: BUCKET_NAME });
    const fileDoc = gridfsFileId
      ? await db.collection(`${BUCKET_NAME}.files`).findOne({ _id: gridfsFileId })
      : await db.collection(`${BUCKET_NAME}.files`).findOne({ filename: safeName });
    if (fileDoc?._id) {
      await bucket.delete(fileDoc._id as ObjectId);
    }
    return;
  }

  const fileDoc = gridfsFileId
    ? await db.collection(`${BUCKET_NAME}.files`).findOne({ _id: gridfsFileId })
    : await db.collection(`${BUCKET_NAME}.files`).findOne({ filename: safeName });
  if (fileDoc?._id) {
    await db.collection(`${BUCKET_NAME}.chunks`).deleteMany({ files_id: fileDoc._id as ObjectId });
    await db.collection(`${BUCKET_NAME}.files`).deleteOne({ _id: fileDoc._id as ObjectId });
  }
}
