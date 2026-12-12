/**
 * @jest-environment node
 */
import type { AgentEvent, Source } from "@/lib/agent/events";
import { applyEvent, type Answer } from "./answer";

const sources: Source[] = [{ id: "a#b", title: "A", snippet: "text", score: 1.5 }];

const searching: AgentEvent[] = [
  { type: "step_start", stepId: "s1", agent: "worker", label: "Searching the documents" },
  { type: "tool_call", callId: "c1", stepId: "s1", name: "search_docs", args: { query: "a" } },
];

function toolCallAfter(result: AgentEvent) {
  const empty: Answer = { text: "", status: "streaming" };
  return [...searching, result].reduce(applyEvent, empty).steps?.[0]?.toolCalls[0];
}

describe("applyEvent with sources", () => {
  it("keeps the sources on the tool call", () => {
    const call = toolCallAfter({
      type: "tool_result",
      callId: "c1",
      ok: true,
      output: "1 source",
      sources,
    });

    expect(call?.sources).toEqual(sources);
  });

  it("adds no sources key when the result has none", () => {
    const call = toolCallAfter({ type: "tool_result", callId: "c1", ok: true, output: "4" });

    expect(call).not.toHaveProperty("sources");
  });
});
