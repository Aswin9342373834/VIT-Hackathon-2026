import crypto from 'node:crypto';
import { mkdirSync, openSync, readSync, closeSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/errors.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const uploadDir = path.resolve(__dirname, '../../uploads');
mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

export const uploadAttachment = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      cb(new AppError(400, 'Unsupported file type. Allowed: JPG, PNG, WEBP, PDF'));
      return;
    }
    cb(null, true);
  },
});

export function validateUploadedFileContent(filePath: string, mimeType: string): void {
  const buf = Buffer.alloc(12);
  let bytesRead = 0;
  const fd = openSync(filePath, 'r');
  try {
    bytesRead = readSync(fd, buf, 0, 12, 0);
  } finally {
    closeSync(fd);
  }

  let valid = false;
  if (mimeType === 'image/jpeg' && bytesRead >= 3) {
    valid = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  } else if (mimeType === 'image/png' && bytesRead >= 4) {
    valid = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  } else if (mimeType === 'image/webp' && bytesRead >= 12) {
    valid = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  } else if (mimeType === 'application/pdf' && bytesRead >= 5) {
    valid = buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }

  if (!valid) {
    try {
      unlinkSync(filePath);
    } catch {
      // ignore cleanup error
    }
    throw new AppError(400, 'Invalid file content: file signature does not match declared type');
  }
}
