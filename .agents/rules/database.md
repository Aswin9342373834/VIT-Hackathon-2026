# Database Rules (MongoDB Atlas + Vector Search + GeoJSON)

Scope: MongoDB Atlas schemas, indexes, vector search, and geospatial queries.

## Conventions
- **Connection**: Connect exclusively from `backend/` (and read-only/vector indexing from `ai-service/` only if explicitly required) using `MONGODB_URI` and `MONGODB_DB_NAME`.
- **Schemas**: Include `createdAt` and `updatedAt` timestamps on all collections. Never store plaintext passwords.
- **Atlas Vector Search**:
  - Store embeddings as `number[]` matching `GEMINI_EMBEDDING_MODEL` dimensions (e.g., 768 for `text-embedding-004`).
  - Define Vector Search index JSON specs in `docs/database/`.
  - Use `$vectorSearch` aggregation stages with `numCandidates` and `limit`.
- **GeoJSON**:
  - Store coordinates as `{ type: "Point", coordinates: [longitude, latitude] }` (`[lng, lat]` order).
  - Create `2dsphere` indexes on location fields for `$near` / `$geoWithin` queries.
