/**
 * @jest-environment node
 */
import type { Chunk } from "./chunker";
import { createLazyRetriever, knowledgeRetriever } from "./knowledge-retriever";

const chunks: Chunk[] = [{ id: "a", documentId: "a", title: "", heading: "", text: "cache" }];

describe("knowledge retriever", () => {
  it("finds the right section in the real documents", async () => {
    const [stop] = await knowledgeRetriever.search("How does the Stop button abort?");
    const [key] = await knowledgeRetriever.search("idempotency key");

    expect(stop?.chunk.id).toBe("cancellation#in-the-browser");
    expect(key?.chunk.id).toBe("errors-and-retries#idempotency-key");
  });

  it("loads the chunks once, also for searches at the same time", async () => {
    const load = jest.fn(async () => chunks);
    const retriever = createLazyRetriever(load);

    await Promise.all([retriever.search("cache"), retriever.search("cache")]);
    await retriever.search("cache");

    expect(load).toHaveBeenCalledTimes(1);
  });

  it("tries again after a failed load", async () => {
    const load = jest.fn(async () => chunks).mockRejectedValueOnce(new Error("no folder"));
    const retriever = createLazyRetriever(load);

    await expect(retriever.search("cache")).rejects.toThrow("no folder");
    expect(await retriever.search("cache")).toHaveLength(1);
  });
});
