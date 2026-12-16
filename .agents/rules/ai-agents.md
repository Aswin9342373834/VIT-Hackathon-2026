# AI Service Rules (Python + FastAPI + Gemini + Multi-Agent)

Scope: `ai-service/` only. Load when building or modifying AI endpoints, RAG, or agents.

## Stack & Conventions
- **Framework**: Python + FastAPI + Pydantic v2 (`pydantic-settings` for env config).
- **LLM & Embeddings**: Official Google Gemini SDK (`google-genai`) using `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_EMBEDDING_MODEL`.
- **RAG & PDF**: Extract PDF text cleanly (`pypdf` or `pymupdf`), chunk with overlap, embed via Gemini embeddings, and query MongoDB Atlas Vector Search.
- **Multi-Agent Architecture**: Decompose complex tasks into focused agents (e.g., Retriever, Analyzer, Synthesizer) with explicit typed inputs/outputs.

## Strict Rules
- **No Fake AI**: Never return hardcoded/mocked LLM outputs or dummy embeddings.
- **Internal Auth**: Verify `X-Internal-Token` header from `backend/` on all non-health endpoints.
- **Stateless API**: Expose clean REST endpoints (`/health`, `/rag/...`, `/agents/...`) consumed only by `backend/`.
