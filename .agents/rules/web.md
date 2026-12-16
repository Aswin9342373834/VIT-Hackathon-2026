# Web Rules (Angular + TypeScript + Tailwind CSS)

Scope: `web/` only. Load when building or modifying the web frontend.

## Stack & Conventions
- **Framework**: Angular (standalone components, strict TypeScript).
- **Routing**: Angular Router with lazy-loaded feature routes and route guards for authenticated views.
- **HTTP**: Angular `HttpClient` with a typed `ApiService` and an HTTP interceptor that attaches the JWT `Authorization: Bearer <token>` header.
- **Styling**: Tailwind CSS utility classes; mobile-first responsive breakpoints (`sm:`, `md:`, `lg:`).
- **Config**: Read `apiBaseUrl` and `appName` from `src/environments/environment.ts` (never hardcode URLs or secrets).

## Boundaries
- Communicate **only** with `backend/` via `apiBaseUrl`.
- Never call `ai-service/` or MongoDB directly.
- Keep UI text and branding driven by config/constants so the app adapts to any hackathon theme.
