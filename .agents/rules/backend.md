# Backend Rules (Node.js + Express + TypeScript)

Scope: `backend/` only. Load when building or modifying the API server.

## Stack & Conventions
- **Runtime**: Node.js + Express.js + strict TypeScript.
- **Validation**: Validate all `req.body`, `req.query`, and `req.params` with **Zod** schemas before controller logic.
- **Auth**: Stateless **JWT** (`Authorization: Bearer <token>`) with middleware `requireAuth` and password hashing (`bcryptjs` or `argon2`).
- **Structure**: `routes/` → `controllers/` → `services/` → `models/`, plus `middlewares/` and `config/env.ts` (Zod-validated env).
- **Responses**: Consistent JSON envelope `{ success, data, error?, meta? }` with proper HTTP status codes.

## Boundaries
- Single API gateway for both `web/` and `mobile/`.
- Proxy/orchestrate AI requests to `ai-service/` using `AI_SERVICE_URL` and `X-Internal-Token`.
- Never expose `GEMINI_API_KEY`, `MONGODB_URI`, or `JWT_SECRET` in responses or logs.
