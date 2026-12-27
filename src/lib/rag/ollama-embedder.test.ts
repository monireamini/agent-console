/**
 * @jest-environment node
 */
import { createOllamaEmbedder } from "./ollama-embedder";

function answering(body: unknown, status = 200): typeof fetch {
  return async () => new Response(JSON.stringify(body), { status });
}

describe("ollama embedder", () => {
  it("sends the texts with the prefix for their kind", async () => {
    let request: { url: unknown; body: unknown } | undefined;
    const send: typeof fetch = async (url, init) => {
      request = { url, body: JSON.parse(String(init?.body)) };
      return new Response(JSON.stringify({ embeddings: [[1, 2]] }));
    };
    const embed = createOllamaEmbedder({ baseUrl: "http://ollama", fetch: send });

    expect(await embed(["stop"], "query")).toEqual([[1, 2]]);
    expect(request).toEqual({
      url: "http://ollama/api/embed",
      body: { model: "nomic-embed-text", input: ["search_query: stop"] },
    });
  });

  it.each([
    ["an error status", answering({}, 404)],
    ["no embeddings", answering({})],
    ["too few vectors", answering({ embeddings: [] })],
    ["a vector that is not numbers", answering({ embeddings: [["a"]] })],
  ])("throws on %s", async (_name, send) => {
    const embed = createOllamaEmbedder({ baseUrl: "http://ollama", fetch: send });

    await expect(embed(["x"], "document")).rejects.toThrow("Ollama");
  });
});
