/**
 * @jest-environment node
 */
import type { Retriever, SearchResult } from "../rag/retriever";
import { runTool } from "./tool-runner";

// A retriever with one chunk. The cast keeps only the fields that the search tool reads.
function retrieverWith(text: string): Retriever {
  const chunk = { id: "a#b", title: "A", heading: "B", text } as SearchResult["chunk"];
  return { search: async () => [{ chunk, score: 1 }] };
}

const search = { name: "search_docs", args: { query: "a" } };

describe("runTool with a search", () => {
  it("gives the model the whole passage and the user only a snippet", async () => {
    const passage = "word ".repeat(100).trim();

    const run = await runTool(search, retrieverWith(passage), 0);

    expect(run.sources?.[0]?.snippet.endsWith("…")).toBe(true);
    expect(run.forModel).toContain(`[1] A › B: ${passage}`);
  });

  it("cuts a very long passage", async () => {
    const run = await runTool(search, retrieverWith("x".repeat(3000)), 0);

    expect(run.forModel).toContain(`${"x".repeat(1000)}…`);
    expect(run.forModel).not.toContain("x".repeat(1001));
  });
});
