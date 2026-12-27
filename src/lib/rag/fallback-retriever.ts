// Uses the second retriever when the first one fails, so a missing model does not break search.
import type { Retriever } from "./retriever";

export function createFallbackRetriever(primary: Retriever, fallback: Retriever): Retriever {
  return {
    async search(query, limit) {
      try {
        return await primary.search(query, limit);
      } catch (error) {
        // Never silent: the results now come from a different search.
        console.warn("[search] falling back to keyword search:", error);
        return fallback.search(query, limit);
      }
    },
  };
}
