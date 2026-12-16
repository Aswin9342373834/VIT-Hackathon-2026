# MongoDB Atlas Strategy

## Collections & Core Patterns
- Every document includes `createdAt` and `updatedAt` (ISO/Date).
- User credentials store salted hashes only (`bcryptjs`).

## Atlas Vector Search
Store document chunk embeddings in a `vector_chunks` (or domain-specific) collection:
```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    }
  ]
}
```
> Adjust `numDimensions` if `GEMINI_EMBEDDING_MODEL` output dimensions differ.

## GeoJSON Support
Store spatial fields as GeoJSON `Point` (`[longitude, latitude]`):
```json
{
  "location": {
    "type": "Point",
    "coordinates": [80.1534, 12.8406]
  }
}
```
Create a `2dsphere` index on `location` for `$near` and `$geoWithin` queries.
