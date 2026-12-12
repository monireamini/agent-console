/**
 * @jest-environment node
 */
import type { Retriever, SearchResult } from "../rag/retriever";
import type { AgentEvent, AgentToolResultEvent } from "./events";
import { buildMockReply, runMockAgent } from "./mock-agent";

function result(id: string, text: string): SearchResult {
  return { chunk: { id, documentId: id, title: "T", heading: "H", text }, score: 1.234 };
}

function retrieverOf(results: SearchResult[]): Retriever {
  return { search: async () => results };
}

const twoResults = retrieverOf([result("a", "First fact. More."), result("b", "Second\nfact.")]);

async function run(prompt: string, retriever: Retriever) {
  const events: AgentEvent[] = [];
  for await (const event of runMockAgent({ prompt }, { delayMs: 0, retriever })) {
    events.push(event);
  }
  return events;
}

const types = (events: AgentEvent[]) => events.map((event) => event.type);
const answer = (events: AgentEvent[]) =>
  events.flatMap((event) => (event.type === "token" ? [event.text] : [])).join("");
const toolResult = (events: AgentEvent[]) =>
  events.find((event): event is AgentToolResultEvent => event.type === "tool_result");

describe("runMockAgent with document search", () => {
  it("searches and sends the sources", async () => {
    const events = await run("facts", twoResults);

    expect(types(events).filter((type) => type !== "token")).toEqual([
      "start",
      "step_start",
      "tool_call",
      "tool_result",
      "step_end",
      "done",
    ]);
    expect(toolResult(events)).toMatchObject({ ok: true, output: "Found 2 sources" });
    expect(toolResult(events)?.sources?.[0]).toEqual({
      id: "a",
      title: "T › H",
      snippet: "First fact. More.",
      score: 1.23,
    });
  });

  it("answers with one marker per source", async () => {
    expect(answer(await run("facts", twoResults))).toBe("First fact. [1] Second fact. [2]");
  });

  it("gives the usual answer when nothing matches", async () => {
    const events = await run("hello", retrieverOf([]));

    expect(toolResult(events)).toMatchObject({ ok: true, output: "No matching documents" });
    expect(toolResult(events)).not.toHaveProperty("sources");
    expect(answer(events)).toBe(buildMockReply("hello"));
  });

  it("reports a failed search and still answers", async () => {
    const broken: Retriever = { search: () => Promise.reject(new Error("no index")) };

    const events = await run("facts", broken);

    expect(toolResult(events)).toMatchObject({ ok: false, output: "The search failed." });
    expect(answer(events)).toBe("I could not search the documents.");
  });

  it("does not search for a calculation", async () => {
    const events = await run("what is 2+2", twoResults);

    expect(events).not.toContainEqual(expect.objectContaining({ name: "search_docs" }));
  });

  it("closes the step when the run is aborted during the search", async () => {
    const controller = new AbortController();
    const events: AgentEvent[] = [];

    for await (const event of runMockAgent(
      { prompt: "facts" },
      { delayMs: 0, retriever: twoResults, signal: controller.signal },
    )) {
      events.push(event);
      if (event.type === "tool_call") controller.abort();
    }

    expect(types(events)).toEqual(["start", "step_start", "tool_call", "step_end", "done"]);
  });
});
