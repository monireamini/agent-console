# 0022 Embeddings with Ollama

## Status

Accepted

## Context

Keyword search misses synonyms (ADR 0013). Embeddings compare meaning, but need a model for every
question. The live demo, CI and the plain Docker image have no model.

## Decision

- With `AGENT_PROVIDER=ollama`, search uses `nomic-embed-text` through Ollama and ranks chunks by
  cosine similarity.
- The mock keeps BM25.
- If embedding fails, search falls back to BM25 and logs a warning.
- Chunk vectors are computed on the first search and kept in memory. No vector database: there
  are only a few dozen chunks.

## Consequences

- Two searches to maintain, behind one `Retriever` interface.
- The first search after a start is slower.
- Embeddings always return the closest chunks, also for an unrelated question. There is no
  minimum score yet.
- Scores from the two searches have different scales. The UI only compares results of one search.
