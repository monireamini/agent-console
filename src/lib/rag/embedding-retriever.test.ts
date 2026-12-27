/**
 * @jest-environment node
 */
import type { Chunk } from "./chunker";
import { cosineSimilarity, createEmbeddingRetriever, type Embed } from "./embedding-retriever";

function chunk(id: string, text: string): Chunk {
  return { id, documentId: id, title: "", heading: "", text };
}

// A fake model with two "meanings": stopping and deploying.
const embed: Embed = async (texts) =>
  texts.map((text) => [/stop|cancel/.test(text) ? 1 : 0, /deploy|ship/.test(text) ? 1 : 0.1]);

const chunks = [chunk("deploy", "deploy the image"), chunk("cancel", "cancel the stream")];

describe("cosineSimilarity", () => {
  it("compares directions, not lengths", () => {
    expect(cosineSimilarity([1, 1], [2, 2])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });
});

describe("embedding retriever", () => {
  it("finds a passage that shares the meaning but not the words", async () => {
    const retriever = await createEmbeddingRetriever(chunks, embed);

    const [first] = await retriever.search("stop the answer");

    expect(first?.chunk.id).toBe("cancel");
  });

  it("embeds the chunks once and then only the query", async () => {
    const spy = jest.fn(embed);
    const retriever = await createEmbeddingRetriever(chunks, spy);

    await retriever.search("stop", 1);
    await retriever.search("ship", 1);

    expect(spy.mock.calls.map(([texts, kind]) => [texts.length, kind])).toEqual([
      [2, "document"],
      [1, "query"],
      [1, "query"],
    ]);
  });
});
