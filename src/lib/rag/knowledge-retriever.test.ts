/**
 * @jest-environment node
 */
import type { Chunk } from "./chunker";
import { createLazyRetriever, knowledgeRetriever, selectRetriever } from "./knowledge-retriever";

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

describe("selectRetriever", () => {
  const env = { AGENT_PROVIDER: "ollama", OLLAMA_URL: "http://ollama" };

  afterEach(() => jest.restoreAllMocks());

  it("keeps keyword search for the mock", () => {
    expect(selectRetriever({})).toBe(knowledgeRetriever);
  });

  it("asks Ollama for embeddings", async () => {
    const send = jest.spyOn(global, "fetch").mockImplementation(async (_url, init) => {
      const { input } = JSON.parse(String(init?.body)) as { input: string[] };
      return new Response(JSON.stringify({ embeddings: input.map(() => [1]) }));
    });

    expect(await selectRetriever(env).search("stop")).toHaveLength(3);
    expect(send.mock.calls[0]?.[0]).toBe("http://ollama/api/embed");
  });

  it("still finds passages when Ollama cannot embed", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("not running"));
    jest.spyOn(console, "warn").mockImplementation(() => undefined);

    const [first] = await selectRetriever(env).search("idempotency key");

    expect(first?.chunk.id).toBe("errors-and-retries#idempotency-key");
  });
});
