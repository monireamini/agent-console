# 0013 Retrieval: keyword search over local documents

## Status

Accepted

## Context

The agent should answer from documents and show where each answer comes from. This is a small
RAG (retrieval-augmented generation). It must be deterministic, testable and easy to explain,
without a model or a database.

## Decision

- **Corpus:** short markdown files in `knowledge/`, about the concepts of this project.
- **Chunking:** one chunk per `##` section. A section over 800 characters is split between
  paragraphs, and the last paragraph of a part is repeated at the start of the next one if it fits.
- **Chunk ids:** `file#heading`, plus `-2`, `-3` for later parts of a split section.
- **Retrieval:** BM25 keyword scoring in TypeScript, top 3 chunks, behind a `Retriever`
  interface whose `search` is async.
- **Index:** built in memory on the first search, then reused.
- **Sources:** `tool_result` gets an optional `sources` array (`id`, `title`, `snippet`, `score`).
  The marker `[1]` in an answer means the first source.

## Consequences

- Keyword search misses synonyms: "abort" does not find "cancel". Embeddings can replace it
  behind the same interface.
- The chunker is not a markdown parser: a `##` line inside a code block would start a section.
  The documents have no code blocks.
- A single paragraph over 800 characters stays whole.
- A heading change changes the chunk id, so a saved source can point to an id that is gone.
- An old client drops the unknown `sources` field: it shows `[1]` with no list.
- The Docker image must copy `knowledge/`.
- Word forms differ: "retry" does not find "retries".
- After a document changes, the `/knowledge` page updates within a minute, but the search index
  stays old until the server restarts.

## Update

With Ollama, search now uses embeddings, and BM25 is the fallback ([ADR 0022](0022-embeddings.md)).
