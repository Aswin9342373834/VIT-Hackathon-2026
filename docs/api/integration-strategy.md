# API Integration Strategy

## Versioning & Base Path
- All client-facing endpoints live under `/api/v1` on `backend/`.
- Both `web/` (`HttpClient`) and `mobile/` (`http`) target `API_BASE_URL` from their respective environment configs.

## Standard Response Envelope
```json
{
  "success": true,
  "data": {},
  "error": null,
  "meta": {}
}
```

## Authentication Flow
1. Clients authenticate via `POST /api/v1/auth/login` or `POST /api/v1/auth/register`.
2. `backend/` issues a signed JWT (`JWT_SECRET`).
3. Clients send `Authorization: Bearer <token>` on protected routes.
4. `backend/` validates payloads with **Zod** and verifies JWT before invoking services or `ai-service/`.

## Backend ↔ AI Service Contract
- `backend/` calls `AI_SERVICE_URL` with header `X-Internal-Token: <INTERNAL_SERVICE_TOKEN>`.
- `ai-service/` rejects unauthenticated internal calls on all non-`/health` routes.
