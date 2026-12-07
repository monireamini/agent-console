/**
 * @jest-environment node
 */
import type { AgentEvent, AgentStepStartEvent, AgentTokenEvent } from "./events";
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

function tokens(events: AgentEvent[]): AgentTokenEvent[] {
  return events.filter((event): event is AgentTokenEvent => event.type === "token");
}

function reviewerStep(events: AgentEvent[]): AgentStepStartEvent | undefined {
  return events.find(
    (event): event is AgentStepStartEvent =>
      event.type === "step_start" && event.agent === "reviewer",
  );
}

describe("runMockAgent with the reviewer", () => {
  it("runs the reviewer step after the worker step", async () => {
    const events = await collect(
      runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0, reviewer: true }),
    );

    expect(types(events).filter((type) => type !== "token")).toEqual([
      "start",
      "step_start",
      "tool_call",
      "tool_result",
      "step_end",
      "step_start",
      "step_end",
      "done",
    ]);
  });

  it("sends the reviewer's text with its stepId and the answer without one", async () => {
    const events = await collect(
      runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0, reviewer: true }),
    );
    const stepId = reviewerStep(events)?.stepId;
    const answer = tokens(events).filter((token) => token.stepId === undefined);
    const review = tokens(events).filter((token) => token.stepId === stepId);

    expect(stepId).toBeDefined();
    expect(answer.map((token) => token.text).join("")).toBe("The answer is 4.");
    expect(review.map((token) => token.text).join("")).toBe(
      "Checked the calculation: 2+2 = 4. The answer matches.",
    );
  });

  it("says that the calculator failed when the tool failed", async () => {
    const events = await collect(
      runMockAgent({ prompt: "what is 5/0" }, { delayMs: 0, reviewer: true }),
    );
    const review = tokens(events).filter((token) => token.stepId !== undefined);

    expect(review.map((token) => token.text).join("")).toBe(
      "The calculator failed (Division by zero). The answer says so honestly.",
    );
  });

  it("has no reviewer unless it is asked for", async () => {
    const events = await collect(runMockAgent({ prompt: "what is 2+2" }, { delayMs: 0 }));

    expect(reviewerStep(events)).toBeUndefined();
  });

  it("has no reviewer when the worker used no tool", async () => {
    const events = await collect(runMockAgent({ prompt: "hello" }, { delayMs: 0, reviewer: true }));

    expect(types(events)).not.toContain("step_start");
  });

  it("skips the review when the run is aborted during the answer", async () => {
    const controller = new AbortController();
    const events: AgentEvent[] = [];

    for await (const event of runMockAgent(
      { prompt: "what is 2+2" },
      { delayMs: 0, reviewer: true, signal: controller.signal },
    )) {
      events.push(event);
      if (event.type === "token") controller.abort();
    }

    expect(reviewerStep(events)).toBeUndefined();
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });

  it("closes the reviewer step when the run is aborted during the review", async () => {
    const controller = new AbortController();
    const events: AgentEvent[] = [];

    for await (const event of runMockAgent(
      { prompt: "what is 2+2" },
      { delayMs: 0, reviewer: true, signal: controller.signal },
    )) {
      events.push(event);
      if (event.type === "token" && event.stepId !== undefined) controller.abort();
    }

    expect(types(events).slice(-3)).toEqual(["token", "step_end", "done"]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });
});
