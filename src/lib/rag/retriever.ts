import type { Chunk } from "./chunker";

export type SearchResult = { chunk: Chunk; score: number };

// Async, so an embeddings retriever that calls a model can take this place later.
export type Retriever = {
  search(query: string, limit?: number): Promise<SearchResult[]>;
};

export const DEFAULT_LIMIT = 3;
