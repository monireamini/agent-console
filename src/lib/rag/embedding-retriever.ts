// Search by meaning. Every chunk and every query becomes a vector, and the chunks whose vectors
// point most in the same direction as the query win. The model is injected, so tests need none.
import type { Chunk } from "./chunker";
import { DEFAULT_LIMIT, type Retriever, type SearchResult } from "./retriever";

// Some embedding models treat a stored text and a question differently.
export type EmbedKind = "document" | "query";

export type Embed = (texts: string[], kind: EmbedKind) => Promise<number[][]>;

// 1 means the same direction, 0 means unrelated.
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    lengthA += x * x;
    lengthB += y * y;
  }
  const length = Math.sqrt(lengthA) * Math.sqrt(lengthB);
  return length === 0 ? 0 : dot / length;
}

// Embeds all chunks once, then only the query on each search.
export async function createEmbeddingRetriever(chunks: Chunk[], embed: Embed): Promise<Retriever> {
  const vectors = await embed(
    chunks.map((chunk) => `${chunk.title} ${chunk.heading} ${chunk.text}`),
    "document",
  );
  const documents = chunks.map((chunk, index) => ({ chunk, vector: vectors[index] ?? [] }));

  return {
    async search(query, limit = DEFAULT_LIMIT): Promise<SearchResult[]> {
      const [queryVector = []] = await embed([query], "query");
      return documents
        .map(({ chunk, vector }) => ({ chunk, score: cosineSimilarity(queryVector, vector) }))
        .filter((result) => result.score > 0)
        .sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id))
        .slice(0, limit);
    },
  };
}
