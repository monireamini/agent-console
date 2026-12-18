/**
 * @jest-environment node
 */
import { knowledgeRetriever } from "../rag/knowledge-retriever";
import {
  buildExampleMessages,
  buildSystemPrompt,
  classifyStart,
  parseToolReply,
  TOOLS,
} from "./tool-protocol";
import { runTool } from "./tool-runner";

const withoutSearch = TOOLS.filter((tool) => tool.name !== "search_docs");

describe("classifyStart with tool names", () => {
  it("treats a tool name followed by : or ( as a broken tool call", () => {
    for (const text of ['SEARCH_DOCS: "x"', "search_docs(", "Calculator: 5"]) {
      expect(classifyStart(text)).toBe("tool");
    }
  });

  it("waits while the text could still become a tool name", () => {
    for (const text of ["Sea", "calc", "Calculator", "search_docs"]) {
      expect(classifyStart(text)).toBe("undecided");
    }
  });

  it("streams normal answers that only start like a tool name", () => {
    for (const text of ["Searching the docs", "Calculators are useful", "Calculation done"]) {
      expect(classifyStart(text)).toBe("answer");
    }
  });
});

describe("the system prompt", () => {
  it("has a firm rule for each tool it offers", () => {
    const prompt = buildSystemPrompt();

    expect(prompt).toContain("always use the calculator");
    expect(prompt).toContain("always use search_docs first");
  });

  it("does not mention the search without the search tool", () => {
    expect(buildSystemPrompt(withoutSearch)).not.toContain("search_docs");
  });
});

describe("buildExampleMessages", () => {
  it("only has tool lines that the parser accepts", () => {
    const lines = buildExampleMessages().filter((message) => message.content.startsWith("TOOL:"));

    expect(lines).toHaveLength(2);
    for (const line of lines) expect(parseToolReply(line.content).ok).toBe(true);
  });

  it("leaves out the search example without the search tool", () => {
    const text = buildExampleMessages(withoutSearch)
      .map((message) => message.content)
      .join("\n");

    expect(text).toContain("calculator");
    expect(text).not.toContain("search_docs");
  });

  it("gives the search result the same shape as a real one", async () => {
    const real = await runTool(
      { name: "search_docs", args: { query: "idempotency key" } },
      knowledgeRetriever,
      0,
    );
    const example = buildExampleMessages().find((message) =>
      message.content.startsWith("Search results."),
    );

    expect(example?.content.split("\n")[0]).toBe(real.forModel.split("\n")[0]);
  });
});
