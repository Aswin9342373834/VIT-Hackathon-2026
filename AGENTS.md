# Project Instructions (AGENTS.md)

Reusable full-stack workspace for VIT Chennai Hackathon 2026. Keep all code, copy, and schemas domain-agnostic until a problem statement is configured via environment variables.

## Architecture & Service Boundaries

```
[web (Angular)] ──┐
                   ├──▶ [backend (Express + TS)] ──▶ [MongoDB Atlas]
[mobile (Flutter)] ┘              │
                                  ▼
                       [ai-service (FastAPI + Gemini)]
```

- **Clients (`web/`, `mobile/`)**: Communicate exclusively with `backend/` over REST (`API_BASE_URL`). Never call `ai-service/` or MongoDB directly.
- **Backend (`backend/`)**: Single API gateway. Handles JWT auth, Zod request/response validation, MongoDB Atlas persistence, and internal calls to `ai-service/`.
- **AI Service (`ai-service/`)**: Stateless/pipeline service for Gemini API, RAG, embeddings, PDF processing, and multi-agent orchestration. Never implement fake or mocked AI responses.
- **Database**: MongoDB Atlas with Atlas Vector Search and GeoJSON (`2dsphere`) support.

## Token & Context Optimization

- Read only the files relevant to your active task.
- Load only the matching rule file from `.agents/rules/` before editing a service:
  - `web/` → `.agents/rules/web.md`
  - `mobile/` → `.agents/rules/mobile.md`
  - `backend/` → `.agents/rules/backend.md`
  - Database/Vector/GeoJSON → `.agents/rules/database.md`
  - `ai-service/` → `.agents/rules/ai-agents.md`
  - Git/Branches/PRs → `.agents/rules/github.md`
- Do not duplicate logic across services; keep shared contracts documented in `docs/api/`.

## Core Engineering Rules

1. **Configurable Identity**: Read product name, domain, URLs, and secrets from environment config — never hardcode them.
2. **Independent Environments**: Each service (`web`, `mobile`, `backend`, `ai-service`) manages its own dependencies and `.env` / config.
3. **Minimal Dependencies**: Install only packages strictly required for the active feature.
4. **No Fake AI**: All AI endpoints must use real Gemini API calls and real embeddings/RAG pipelines.
5. **Security**: Never commit `.env`, API keys, JWT secrets, or DB URIs. Validate all external inputs.
6. **Git Discipline**: Work on feature branches and merge via Pull Requests per `.agents/rules/github.md`.
