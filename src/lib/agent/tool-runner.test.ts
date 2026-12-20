/**
 * @jest-environment node
 */
import { knowledgeRetriever } from "../rag/knowledge-retriever";
import { runTool, toolLabel } from "./tool-runner";

describe("runTool", () => {
  it("calculates", async () => {
    const run = await runTool({ name: "calculator", args: { expression: "12*7" } }, undefined, 0);

    expect(run).toEqual({ ok: true, output: "84", forModel: "The calculator says: 12*7 = 84" });
  });

  it("tells the model when a calculation has more than one operation", async () => {
    const run = await runTool(
      { name: "calculator", args: { expression: "(1+2)*3" } },
      undefined,
      0,
    );

    expect(run.ok).toBe(false);
    expect(run.forModel).toContain("one operation at a time");
  });

  it("tells the model when the calculation itself fails", async () => {
    const run = await runTool({ name: "calculator", args: { expression: "5/0" } }, undefined, 0);

    expect(run).toMatchObject({ ok: false, output: "Division by zero" });
    expect(run.forModel).toContain("The calculator failed");
  });

  it("searches the documents and numbers the sources from the offset", async () => {
    const call = { name: "search_docs", args: { query: "idempotency key" } };

    const first = await runTool(call, knowledgeRetriever, 0);
    const later = await runTool(call, knowledgeRetriever, 2);

    expect(first.sources?.[0]?.id).toBe("errors-and-retries#idempotency-key");
    expect(first.forModel).toContain("[1] ");
    expect(later.forModel).toContain("[3] ");
    expect(later.forModel).not.toContain("[1] ");
  });

  it("says so when nothing matches", async () => {
    const run = await runTool(
      { name: "search_docs", args: { query: "zzzxqj" } },
      knowledgeRetriever,
      0,
    );

    expect(run.ok).toBe(true);
    expect(run.sources).toBeUndefined();
    expect(run.forModel).toContain("No document matched");
  });

  it("does not search without a retriever", async () => {
    const run = await runTool({ name: "search_docs", args: { query: "a" } }, undefined, 0);

    expect(run.ok).toBe(false);
  });

  it("does not run a tool it does not know", async () => {
    const run = await runTool({ name: "shell", args: {} }, undefined, 0);

    expect(run).toMatchObject({ ok: false, output: "Unknown tool: shell" });
  });
});

describe("toolLabel", () => {
  it("names the steps of the trace", () => {
    expect(toolLabel("calculator")).toBe("Using the calculator");
    expect(toolLabel("search_docs")).toBe("Searching the documents");
    expect(toolLabel("other")).toBe("Using other");
  });
});
