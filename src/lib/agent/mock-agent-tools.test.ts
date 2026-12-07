/**
 * @jest-environment node
 */
import type { AgentEvent, AgentToolCallEvent, AgentToolResultEvent } from "./events";
import { runMockAgent } from "./mock-agent";

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of events) {
    all.push(event);
  }
  return all;
}

function types(events: AgentEvent[]): string[] {
  return events.map((event) => event.type);
}

function answerText(events: AgentEvent[]): string {
  return events.flatMap((event) => (event.type === "token" ? [event.text] : [])).join("");
}

describe("runMockAgent with the calculator tool", () => {
  it("sends the trace events in order, then the answer", async () => {
    const events = await collect(runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0 }));

    expect(types(events).filter((type) => type !== "token")).toEqual([
      "start",
      "step_start",
      "tool_call",
      "tool_result",
      "step_end",
      "done",
    ]);
    expect(answerText(events)).toBe("The answer is 4.");
  });

  it("links the call to its step and the result to its call", async () => {
    const events = await collect(runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0 }));
    const call = events.find((e): e is AgentToolCallEvent => e.type === "tool_call");
    const result = events.find((e): e is AgentToolResultEvent => e.type === "tool_result");
    const step = events.find((e) => e.type === "step_start");

    expect(call).toMatchObject({ name: "calculator", args: { expression: "2+2" } });
    expect(call?.stepId).toBe(step && "stepId" in step ? step.stepId : undefined);
    expect(result).toMatchObject({ callId: call?.callId, ok: true, output: "4" });
  });

  it("reports a failed calculation with ok false and still answers", async () => {
    const events = await collect(runMockAgent({ prompt: "what is 5/0" }, { delayMs: 0 }));
    const result = events.find((e): e is AgentToolResultEvent => e.type === "tool_result");

    expect(result).toMatchObject({ ok: false, output: "Division by zero" });
    expect(answerText(events)).toBe("I could not calculate that: Division by zero");
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("uses no tool when the prompt has no calculation", async () => {
    const events = await collect(runMockAgent({ prompt: "hello" }, { delayMs: 0 }));

    expect(types(events)).not.toContain("step_start");
    expect(types(events)).not.toContain("tool_call");
  });

  it("ends with exactly one terminal event", async () => {
    const events = await collect(runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0 }));

    expect(events.filter((e) => e.type === "done" || e.type === "error")).toHaveLength(1);
  });

  it("stops before the tool when the signal is already aborted", async () => {
    const events = await collect(
      runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0, signal: AbortSignal.abort() }),
    );

    expect(types(events)).toEqual(["start", "done"]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });

  it("closes the step when the signal aborts during the tool call", async () => {
    const controller = new AbortController();
    const events: AgentEvent[] = [];

    for await (const event of runMockAgent(
      { prompt: "what is 2+2" },
      { delayMs: 0, signal: controller.signal },
    )) {
      events.push(event);
      if (event.type === "tool_call") controller.abort();
    }

    expect(types(events)).toEqual(["start", "step_start", "tool_call", "step_end", "done"]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });
});
