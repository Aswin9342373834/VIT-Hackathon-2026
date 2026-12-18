# JANASETU AI — Free Render Web Services Deployment Guide

**Date:** 2026-12-18  
**Project:** JANASETU AI — Petition Triage Engine for Citizen Grievances  
**Repository:** `https://github.com/Aswin9342373834/VIT-Hackathon-2026.git`  
**Branch:** `main`

---

## 1. AI Service Configuration (Render Free Web Service)

Create a standalone **Web Service** in the Render Dashboard (no Blueprint or payment card required):

- **Name:** `janasetu-ai-service`
- **Runtime:** `Python 3`
- **Branch:** `main`
- **Root Directory:** `ai-service`
- **Plan:** `Free`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`

### Required & Optional Environment Variables (`ai-service/app/config.py`)
- `APP_NAME`: `JANASETU AI`
- `APP_DOMAIN`: `civic-grievance-triage`
- `INTERNAL_SERVICE_TOKEN`: Shared secret (min 16 chars, identical to backend)
- `GEMINI_API_KEY`: Optional (production triage `v2.0.0` works without it; needed only for Gemini Vision fallback)
- `OPENAI_API_KEY`: Optional (needed only for OpenAI GPT Vision)

---

## 2. Backend Service Configuration (Render Free Web Service)

Create a second standalone **Web Service** in the Render Dashboard:

- **Name:** `janasetu-backend`
- **Runtime:** `Node`
- **Branch:** `main`
- **Root Directory:** `backend`
- **Plan:** `Free`
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health` (DB check: `/api/health/database`)

### Required Environment Variables (`backend/src/config/env.ts`)
- `NODE_ENV`: `production`
- `APP_NAME`: `JANASETU AI`
- `APP_DOMAIN`: `civic-grievance-triage`
- `MONGODB_URI`: MongoDB Atlas SRV connection string
- `MONGODB_DB_NAME`: `hackathon_db`
- `JWT_SECRET`: Strong random secret (min 16 chars)
- `JWT_EXPIRES_IN`: `7d`
- `INTERNAL_SERVICE_TOKEN`: Same shared secret configured in `janasetu-ai-service`
- `AI_SERVICE_URL`: Deployed URL of `janasetu-ai-service` (e.g. `https://janasetu-ai-service.onrender.com`)
- `CORS_ORIGINS`: Comma-separated allowed origins (include your final Vercel Hobby URL, e.g. `https://janasetu-ai.vercel.app`)

> Note: `backend/src/server.ts` listens on `env.PORT` (Render injects `PORT`). Do not hardcode `PORT` or expose secrets in Angular/Flutter.

---

## 3. Free-Tier Limitations & Architecture

- **750 Free Instance Hours/Month:** Shared across free web services in a Render workspace.
- **15-Minute Idle Sleep:** Free services spin down after 15 minutes of inactivity; the first request after idle incurs cold-start latency. No artificial keep-alive traffic is configured.
- **Ephemeral Filesystem:** Render Free has no persistent disks.

### File Storage Architecture (MongoDB GridFS)
- `backend/src/middlewares/upload.ts` uses `multer.memoryStorage()` with magic-byte validation (`validateUploadedBuffer` for JPEG, PNG, WEBP, PDF; 5 MB & 3-file limits).
- `backend/src/services/evidenceStorage.ts` streams citizen attachments and officer `BEFORE`/`AFTER` evidence into MongoDB Atlas **GridFS** (`evidence_files` bucket) and records `gridfsFileId` in complaint/resolution documents, with backward-compatible fallback for any legacy local files.
- Authenticated downloads (`GET /api/v1/complaints/:id/attachments/:filename`) enforce citizen ownership and officer/admin RBAC.

---

## 4. Validation Results

| Component | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| AI Service | `.\.venv\Scripts\python.exe -c "import uvicorn; from app.main import app"` + `pytest -v` | **PASS** | `IMPORT_OK HackathonApp AI Service`, `11/11` passed |
| Backend | `npm run typecheck; npm run build; npm test` | **PASS** | Exited `0`, `8/8` passed (including GridFS upload/retrieval/404/403/delete) |
| Angular Web | `npx tsc --noEmit; npm run build` | **PASS** | Exited `0`, output in `web/dist/hackathon-web` |
| Flutter Mobile | `flutter pub get; flutter analyze; flutter test` | **PASS** | `No issues found!`, `6/6` passed |

---

## 5. Manual Render & Vercel Deployment Steps

1. Deploy `janasetu-ai-service` first on Render Dashboard (`rootDir: ai-service`, Free plan) and confirm `GET /health` returns HTTP `200`.
2. Deploy `janasetu-backend` on Render Dashboard (`rootDir: backend`, Free plan) with `AI_SERVICE_URL` set to the live AI service URL; confirm `GET /api/health` and `GET /api/health/database` return HTTP `200`.
3. Update `web/src/environments/environment.ts` (`apiBaseUrl`) with the live Render backend URL, deploy `web/` to Vercel Hobby (`dist/hackathon-web`, `web/vercel.json` SPA fallback), and add the Vercel URL to `CORS_ORIGINS` on Render.
4. Build the Flutter release APK with `--dart-define=API_BASE_URL=https://<your-backend>.onrender.com/api/v1`.

---

## 6. Remaining Blockers

- **Manual Platform Auth Required:** Services are not yet live because Render and Vercel dashboards require user authentication. No deployment URLs are fabricated.
