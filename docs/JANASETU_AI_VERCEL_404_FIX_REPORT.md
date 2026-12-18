# JANASETU AI — Vercel Production 404 Fix Report

**Date:** 2026-12-18  
**Website:** `https://janasetu-ai-eight.vercel.app`  
**Repository:** `https://github.com/Aswin9342373834/VIT-Hackathon-2026` (`main`)

---

## 1. Root Cause

- `web/angular.json` uses `@angular-devkit/build-angular:application` with `"outputPath": "dist/hackathon-web"`.
- In Angular 19, the `application` builder emits static browser assets and `index.html` into **`dist/hackathon-web/browser/`**, leaving `dist/hackathon-web/` with only `3rdpartylicenses.txt`, `prerendered-routes.json`, and the `browser/` subdirectory.
- Before the fix, `https://janasetu-ai-eight.vercel.app` returned `HTTP 404`, whereas `https://janasetu-ai-eight.vercel.app/browser/index.html` returned `HTTP 200`—confirming Vercel's Root Directory (`web`) and build (`npm run build`) succeeded, but Vercel was serving `dist/hackathon-web` instead of `dist/hackathon-web/browser`.

---

## 2. Files Changed

- `web/vercel.json`: Added `"buildCommand": "npm run build"` and `"outputDirectory": "dist/hackathon-web/browser"` alongside the SPA fallback rewrite (`/(.*) -> /index.html`).

---

## 3. Correct Output Directory & Build Results

- **Root Directory:** `web`
- **Build Command:** `npm run build`
- **Correct Output Directory:** `dist/hackathon-web/browser`
- **Typecheck (`npx tsc --noEmit`):** **PASS** (exited `0`)
- **Production Build (`npm run build`):** **PASS** (`Initial total: 331.37 kB`)

---

## 4. Live Vercel Production Verification

After pushing commit `48a2b3a` to `origin/main`:

| Route | HTTP Status | SPA Shell (`<app-root>`) |
| :--- | :--- | :--- |
| `/` | `200` | `True` |
| `/login` | `200` | `True` |
| `/register` | `200` | `True` |
| `/auth/login` | `200` | `True` |
| `/auth/register` | `200` | `True` |

---

## 5. Remaining Note

- Remember that `web/src/environments/environment.ts` currently uses `apiBaseUrl: '/api/v1'`. Once your Render backend (`janasetu-backend`) is live, update `apiBaseUrl` (or add a Vercel `/api/*` rewrite to your Render backend URL) and add `https://janasetu-ai-eight.vercel.app` to `CORS_ORIGINS` on Render.
