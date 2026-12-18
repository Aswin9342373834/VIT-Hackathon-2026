# JANASETU AI — Production Citizen Registration HTTP 405 Fix Report

**Date:** 2026-12-18  
**Frontend:** `https://janasetu-ai-eight.vercel.app`  
**Backend:** `https://janasetu-backend.onrender.com`  
**Repository:** `https://github.com/Aswin9342373834/VIT-Hackathon-2026` (`main`)

---

## 1. Root Cause

- `web/src/environments/environment.ts` had `apiBaseUrl: '/api/v1'`.
- In production on Vercel, Angular's `AuthService.register()` (`POST ${environment.apiBaseUrl}/auth/register`) therefore sent `POST https://janasetu-ai-eight.vercel.app/api/v1/auth/register` to Vercel's static host instead of the Render backend.
- Vercel's SPA rewrite (`/(.*) -> /index.html`) only serves `GET`/`HEAD` on static files, returning **`HTTP 405 Method Not Allowed`** for `POST`.

---

## 2. Files Changed

- `web/src/environments/environment.ts`: Updated `apiBaseUrl` from `'/api/v1'` to `'https://janasetu-backend.onrender.com/api/v1'` (keeping `environment.development.ts` unchanged at `'http://localhost:5000/api/v1'`).

---

## 3. Automated Validation Results

| Check | Command | Result |
| :--- | :--- | :--- |
| Angular Typecheck | `cd web; npx tsc --noEmit` | **PASS** (exited `0`) |
| Angular Karma Tests | `cd web; npx ng test --watch=false --browsers=ChromeHeadless` | **PASS** (`19/19` passed) |
| Angular Production Build | `cd web; npm run build` | **PASS** (`web/dist/hackathon-web/browser`) |
| Backend Typecheck & Build | `cd backend; npm run typecheck; npm run build` | **PASS** (exited `0`) |
| Backend API Tests | `cd backend; npm test` | **PASS** (`8/8` passed) |

---

## 4. Live Production Verification

### 4.1 Direct Render Backend (`https://janasetu-backend.onrender.com`)
- `GET /api/health/database` → **HTTP 200** (`database: "hackathon_db"`, `status: "ok"`, `latencyMs: 476`)
- `OPTIONS /api/v1/auth/register` (`Origin: https://janasetu-ai-eight.vercel.app`) → **HTTP 204** (`Access-Control-Allow-Origin: https://janasetu-ai-eight.vercel.app`)
- `POST /api/v1/auth/register` (invalid payload) → **HTTP 400**
- `POST /api/v1/auth/register` (valid citizen, spoofed `role: "admin"` ignored) → **HTTP 201** (`role: "citizen"`, no `password`/`passwordHash` returned)
- `POST /api/v1/auth/register` (duplicate email) → **HTTP 409**
- `POST /api/v1/auth/login` → **HTTP 200**
- `GET /api/v1/auth/me` (with Bearer JWT) → **HTTP 200**

### 4.2 Live Vercel Website (`https://janasetu-ai-eight.vercel.app`)
- Registered `prod_web_1797571338073@example.com` on `/auth/register`:
  - `POST https://janasetu-backend.onrender.com/api/v1/auth/register` → **HTTP 201 Created**
  - Redirected to `/citizen/dashboard`; `GET /complaints` (`200`) and `GET /notifications` (`200`).
- Signed out and logged in on `/auth/login`:
  - `POST https://janasetu-backend.onrender.com/api/v1/auth/login` → **HTTP 200 OK**
  - Redirected to `/citizen/dashboard` with zero HTTP `>=400` or console errors.

---

## 5. Deployment Commit

- **Fix Commit (`main`):** `82e80fe2a94567fb3d1fec1b595f6da360c9b7f3` (`fix: point Angular production apiBaseUrl to Render backend`)
