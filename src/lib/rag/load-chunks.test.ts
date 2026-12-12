/**
 * @jest-environment node
 */
import { MAX_CHUNK_LENGTH } from "./chunker";
import { loadChunks } from "./load-chunks";

describe("the knowledge folder", () => {
  it("has six documents, unique chunk ids and no oversized chunk", async () => {
    const chunks = await loadChunks();
    const ids = chunks.map((chunk) => chunk.id);

    expect(new Set(chunks.map((chunk) => chunk.documentId)).size).toBe(6);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chunks.filter((chunk) => chunk.text.length > MAX_CHUNK_LENGTH)).toEqual([]);
  });
});
