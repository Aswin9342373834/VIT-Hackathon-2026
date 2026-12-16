# Architecture Overview

## System Topology

```
┌─────────────────┐       REST + JWT        ┌──────────────────────────┐
│  web/ (Angular) │ ──────────────────────▶ │                          │
└─────────────────┘                         │  backend/ (Express + TS) │ ──▶ MongoDB Atlas
┌─────────────────┐       REST + JWT        │  API Gateway & Auth      │     (Docs, Vector, GeoJSON)
│ mobile/(Flutter)│ ──────────────────────▶ │                          │
└─────────────────┘                         └────────────┬─────────────┘
                                                         │ Internal HTTP + X-Internal-Token
                                                         ▼
                                            ┌──────────────────────────┐
                                            │ ai-service/ (FastAPI)    │
                                            │ Gemini, RAG, PDF, Agents │
                                            └──────────────────────────┘
```

## Design Principles

1. **Single API Gateway**: `web/` and `mobile/` share identical REST contracts on `backend/src` (`/api/v1/*`). Neither client ever connects directly to `ai-service/` or MongoDB Atlas.
2. **Service Independence**: Each service has its own dependency manifest, environment config, and runtime.
3. **Domain Agnosticism**: Product name (`APP_NAME`), domain (`APP_DOMAIN`), URLs, and credentials are injected via environment variables.
4. **Real AI Pipeline**: `ai-service/` integrates directly with Google Gemini API for generation, embeddings, PDF ingestion, and multi-agent orchestration.
