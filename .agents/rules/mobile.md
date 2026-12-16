# Mobile Rules (Flutter + Dart + Material 3)

Scope: `mobile/` only. Load when building or modifying the Android/iOS mobile app.

## Stack & Conventions
- **Framework**: Flutter (Dart, null-safe, Material 3 `useMaterial3: true`).
- **Targets**: Android and iOS responsive layouts (`LayoutBuilder`, `MediaQuery`, safe areas).
- **Networking**: REST client (`http` or `dio`) with centralized base URL, auth token injection, and unified error handling.
- **Config**: Pass `API_BASE_URL` and `APP_NAME` via `--dart-define` (with `AppConfig` defaults for local dev). Never commit secrets or keystore/plist credentials.

## Boundaries
- Communicate **only** with `backend/` over REST (`API_BASE_URL`).
- Never call `ai-service/` or MongoDB directly.
- Keep models aligned with `docs/api/` contracts shared with `web/`.
