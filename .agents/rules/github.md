# Git & GitHub Workflow Rules

Scope: Version control, branching, commits, and Pull Requests.

## Branching Strategy
- `main`: Protected, always deployable. Never commit directly to `main`.
- Feature branches: `feat/<scope>-<short-desc>` (e.g., `feat/backend-auth`, `feat/web-dashboard`, `feat/ai-rag-pipeline`).
- Fix branches: `fix/<scope>-<short-desc>`.
- Docs/chore: `docs/<short-desc>`, `chore/<short-desc>`.

## Commit & PR Guidelines
- Use Conventional Commits: `feat(backend): ...`, `fix(mobile): ...`, `docs: ...`.
- Keep PRs scoped to one service or one vertical slice.
- Before opening a PR:
  1. Ensure no `.env` or secret files are staged (`git status`).
  2. Run service-specific typecheck/lint/tests.
  3. Reference any API/schema changes in `docs/`.
