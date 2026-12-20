import type { AgentEvent } from "@/lib/agent/events";
import { toExchange } from "@/lib/conversations/exchange";
import { applyEvent, type Answer } from "./answer";

const empty: Answer = { text: "", status: "streaming" };

describe("the provider of an answer", () => {
  it("is set by a start event that has one", () => {
    const start: AgentEvent = { type: "start", runId: "r", provider: { name: "mock" } };

    expect(applyEvent(empty, start)).toEqual({ ...empty, provider: { name: "mock" } });
  });

  it("is not added by a start event without one", () => {
    expect(applyEvent(empty, { type: "start", runId: "r" })).toBe(empty);
  });

  it("is saved with the exchange", () => {
    const exchange = toExchange("e1", "Hi", [
      { type: "start", runId: "r", provider: { name: "ollama", model: "tiny" } },
      { type: "token", text: "Hello" },
      { type: "done", reason: "complete" },
    ]);

    expect(exchange.answer.provider).toEqual({ name: "ollama", model: "tiny" });
  });
});
