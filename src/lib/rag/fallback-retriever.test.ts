/**
 * @jest-environment node
 */
import { createFallbackRetriever } from "./fallback-retriever";
import type { Retriever, SearchResult } from "./retriever";

function result(id: string): SearchResult {
  return { chunk: { id, documentId: id, title: "", heading: "", text: "" }, score: 1 };
}

const fallback: Retriever = { search: async () => [result("keyword")] };

describe("fallback retriever", () => {
  afterEach(() => jest.restoreAllMocks());

  it("uses the first retriever while it works", async () => {
    const retriever = createFallbackRetriever(
      { search: async () => [result("meaning")] },
      fallback,
    );

    expect(await retriever.search("stop")).toEqual([result("meaning")]);
  });

  it("uses the second one and says so when the first fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const retriever = createFallbackRetriever(
      { search: () => Promise.reject(new Error("no model")) },
      fallback,
    );

    expect(await retriever.search("stop")).toEqual([result("keyword")]);
    expect(warn).toHaveBeenCalled();
  });
});
