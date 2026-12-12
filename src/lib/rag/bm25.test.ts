/**
 * @jest-environment node
 */
import { createBm25Retriever } from "./bm25";
import type { Chunk } from "./chunker";

function chunk(id: string, text: string): Chunk {
  return { id, documentId: id, title: "", heading: "", text };
}

async function ids(chunks: Chunk[], query: string, limit?: number): Promise<string[]> {
  const results = await createBm25Retriever(chunks).search(query, limit);
  return results.map((result) => result.chunk.id);
}

describe("createBm25Retriever", () => {
  it("returns only chunks that have a query word", async () => {
    const chunks = [chunk("a", "stream tokens"), chunk("b", "delete history")];

    expect(await ids(chunks, "tokens")).toEqual(["a"]);
  });

  it("gives a rare word more weight than a common one", async () => {
    const chunks = [
      chunk("a", "agent stream"),
      chunk("b", "agent retry"),
      chunk("c", "agent store"),
    ];

    expect((await ids(chunks, "agent retry"))[0]).toBe("b");
  });

  it("prefers the shorter chunk when the word count is the same", async () => {
    const chunks = [chunk("a", "cache one two three four five"), chunk("b", "cache one")];

    expect(await ids(chunks, "cache")).toEqual(["b", "a"]);
  });

  it("ignores case, punctuation and stop words", async () => {
    const chunks = [chunk("a", "The Abort signal.")];

    expect(await ids(chunks, "ABORT?")).toEqual(["a"]);
    expect(await ids(chunks, "how does the")).toEqual([]);
  });

  it("limits the results and orders equal scores by id", async () => {
    const chunks = ["d", "b", "c", "a"].map((id) => chunk(id, "same words"));

    expect(await ids(chunks, "same")).toEqual(["a", "b", "c"]);
    expect(await ids(chunks, "same", 1)).toEqual(["a"]);
  });
});
