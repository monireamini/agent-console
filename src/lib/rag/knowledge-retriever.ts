import { createBm25Retriever } from "./bm25";
import type { Chunk } from "./chunker";
import { loadChunks } from "./load-chunks";
import type { Retriever } from "./retriever";

// Turns the chunks into something searchable. Embeddings need a model call, so it may be async.
export type BuildIndex = (chunks: Chunk[]) => Retriever | Promise<Retriever>;

// Builds the index on the first search and keeps it. The promise is cached, not the result, so
// two searches at the same moment share one load.
export function createLazyRetriever(
  load: () => Promise<Chunk[]>,
  build: BuildIndex = createBm25Retriever,
): Retriever {
  let index: Promise<Retriever> | null = null;

  return {
    async search(query, limit) {
      index ??= load()
        .then(build)
        .catch((error: unknown) => {
          // Do not keep a failure: the next search tries again.
          index = null;
          throw error;
        });
      return (await index).search(query, limit);
    },
  };
}

export const knowledgeRetriever = createLazyRetriever(loadChunks);
