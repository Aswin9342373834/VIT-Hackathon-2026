<<<<<<< HEAD
# VIT Chennai Hackathon 2026 — Reusable Workspace

A modular, domain-agnostic full-stack starter workspace designed for rapid hackathon development. Project identity, domain, API endpoints, and credentials are fully configurable.

## Technology Stack

| Layer | Stack |
| :--- | :--- |
| **Web (`web/`)** | Angular, TypeScript, Angular Router, HttpClient, Tailwind CSS |
| **Mobile (`mobile/`)** | Flutter, Dart, Material 3 (Android & iOS), REST API integration |
| **Backend (`backend/`)** | Node.js, Express.js, TypeScript, Zod, JWT Authentication |
| **AI Service (`ai-service/`)** | Python, FastAPI, Gemini API, RAG, Embeddings, PDF Processing, Multi-Agent |
| **Database** | MongoDB Atlas (Document, Atlas Vector Search, GeoJSON) |
| **VCS** | Git, GitHub (Feature branches + Pull Requests) |

## Repository Structure

```
VIT-Hackathon-2026/
├── web/            # Angular web application
├── mobile/         # Flutter mobile application (Android & iOS)
├── backend/        # Express + TypeScript REST API & gateway
├── ai-service/     # FastAPI + Gemini AI & RAG service
├── docs/           # Architecture, API, Database, Deployment docs
├── .agents/rules/  # Scoped AI coding rules per technology
├── AGENTS.md       # Root agent instructions
├── .env.example    # Root environment template
└── .gitignore      # Secret & build artifact exclusions
```

## Quick Start

1. Copy `.env.example` to `.env` in each service (`backend/.env`, `ai-service/.env`, and configure `web/` & `mobile/` environment files).
2. Review [Architecture Overview](docs/architecture/overview.md) and [API Integration Strategy](docs/api/integration-strategy.md).
3. Follow service-specific setup in `docs/deployment/local-setup.md`.
=======
# VIT-Hackathon-2026
>>>>>>> origin/main
