# JANASETU AI — 100% Free Render Deployment & MongoDB GridFS Evidence Report

**Date:** 2026-12-18  
**Project:** JANASETU AI (`VIT-Hackathon-2026`)  
**Repository:** `https://github.com/Aswin9342373834/VIT-Hackathon-2026.git`  
**Branch:** `main`

---

## 1. Render Free Blueprint Configuration (`render.yaml`)

- **No Paid Resources or Persistent Disks:** Removed `disk:` from `janasetu-backend` and configured `plan: free` on both services:
  1. `janasetu-ai-service` (`runtime: python`, `rootDir: ai-service`, `plan: free`, `pip install -r requirements.txt`, `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, `healthCheckPath: /health`).
  2. `janasetu-backend` (`runtime: node`, `rootDir: backend`, `plan: free`, `npm ci && npm run build`, `npm start`, `healthCheckPath: /api/health`).
- **Environment Variable Names (secrets marked `sync: false`, never hardcoded):**
  - AI Service: `APP_NAME`, `APP_DOMAIN`, `INTERNAL_SERVICE_TOKEN`, `GEMINI_API_KEY`, `OPENAI_API_KEY`.
  - Backend: `NODE_ENV`, `APP_NAME`, `APP_DOMAIN`, `MONGODB_URI`, `MONGODB_DB_NAME=hackathon_db`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `INTERNAL_SERVICE_TOKEN`, `AI_SERVICE_URL`, `CORS_ORIGINS`.

---

## 2. Persistent Evidence Storage via MongoDB GridFS

- **Files Changed:**
  - `backend/src/middlewares/upload.ts`: Switched Multer from `diskStorage` to `multer.memoryStorage()`, added `generateSafeFilename` and `validateUploadedBuffer` (magic-byte signature checks for JPEG, PNG, WEBP, PDF; 5 MB & 3-file limits preserved).
  - `backend/src/services/evidenceStorage.ts`: Implemented `saveEvidenceFile`, `readEvidenceBuffer`, and `deleteEvidenceFile` using native MongoDB `GridFSBucket` (`evidence_files` bucket) with backward-compatible fallback for any legacy local-disk files.
  - `backend/src/models/schemas.ts`: Added optional `gridfsFileId?: ObjectId` to `AttachmentMetadata` and `ResolutionEvidenceItem`.
  - `backend/src/routes/complaints.ts` & `backend/src/routes/resolution.ts`: Persisted citizen attachments and officer `BEFORE`/`AFTER` evidence in GridFS, streamed authorized downloads via `GET /api/v1/complaints/:id/attachments/:filename`, loaded GridFS buffers for GPT Vision / comparison, and deleted GridFS files on `DELETE /:id/evidence/:evidenceType/:filename`.
  - `backend/tests/inMemoryDb.ts` & `backend/tests/api.test.ts`: Added GridFS upload, retrieval, `404` missing-file, `403` unauthorized access, and `DELETE` cleanup tests.

---

## 3. Validation Results

| Suite | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| Backend Typecheck & Build | `cd backend; npm run typecheck; npm run build` | **PASS** | Exited `0` |
| Backend Tests (incl. GridFS) | `cd backend; npm test` | **PASS** | `8/8` passed (`api.test.ts`) |
| AI Service Pytest | `cd ai-service; .\.venv\Scripts\python.exe -m pytest -v` | **PASS** | `11/11` passed |
| Angular Typecheck & Build | `cd web; npx tsc --noEmit; npm run build` | **PASS** | Exited `0`, output in `web/dist/hackathon-web` |
| Flutter Analyze & Tests | `cd mobile; flutter analyze; flutter test` | **PASS** | `No issues found!`, `6/6` passed |

---

## 4. Render Free Tier Constraints & Limitations

1. **750 Free Instance Hours/Month:** Shared across free web services in a Render workspace.
2. **15-Minute Spin-Down:** Free web services sleep after 15 minutes of inactivity (first request after idle incurs cold-start latency). No artificial keep-alive traffic is configured.
3. **Ephemeral Local Filesystem:** Resolved by storing all new evidence in MongoDB Atlas GridFS instead of local disk.
4. **Live Render/Vercel Deployment:** Not yet executed from CLI (requires user authentication on Render & Vercel dashboards).
