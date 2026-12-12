// BM25 keyword scoring. A chunk scores higher when it has the query words often, when those
// words are rare in the other chunks, and when the chunk is short. Pure, no file access.
import type { Chunk } from "./chunker";
import { DEFAULT_LIMIT, type Retriever, type SearchResult } from "./retriever";

// How fast repeating a word stops helping.
const K1 = 1.2;
// How strongly long chunks are penalised (0 = not at all).
const B = 0.75;

const STOP_WORDS = new Set(
  "a an and are as at be by can do does for from how in is it of on or that the this to what when why with work works".split(
    " ",
  ),
);

export function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "" && !STOP_WORDS.has(word));
}

function countWords(words: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

export function createBm25Retriever(chunks: Chunk[]): Retriever {
  // The index: built once, then only read.
  const documents = chunks.map((chunk) => {
    const words = tokenizeWords(`${chunk.title} ${chunk.heading} ${chunk.text}`);
    return { chunk, length: words.length, counts: countWords(words) };
  });
  const averageLength =
    documents.reduce((sum, document) => sum + document.length, 0) / (documents.length || 1);
  // In how many chunks each word appears.
  const frequency = countWords(documents.flatMap((document) => [...document.counts.keys()]));

  function weight(word: string): number {
    const found = frequency.get(word) ?? 0;
    return Math.log(1 + (documents.length - found + 0.5) / (found + 0.5));
  }

  return {
    async search(query, limit = DEFAULT_LIMIT): Promise<SearchResult[]> {
      const words = [...new Set(tokenizeWords(query))];
      return documents
        .map(({ chunk, length, counts }) => {
          const penalty = K1 * (1 - B + (B * length) / averageLength);
          const score = words.reduce((sum, word) => {
            const count = counts.get(word) ?? 0;
            return sum + (weight(word) * count * (K1 + 1)) / (count + penalty);
          }, 0);
          return { chunk, score };
        })
        .filter((result) => result.score > 0)
        .sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id))
        .slice(0, limit);
    },
  };
}
