/**
 * @jest-environment node
 */
import type { AgentEvent, AgentTokenEvent } from "./events";
import { buildMockReply, runMockAgent } from "./mock-agent";

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of events) {
    all.push(event);
  }
  return all;
}

function tokenTexts(events: AgentEvent[]): string[] {
  return events.filter((e): e is AgentTokenEvent => e.type === "token").map((e) => e.text);
}

describe("runMockAgent", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("streams start, tokens and a final done event", async () => {
    const events = await collect(runMockAgent({ prompt: "hello" }, { delayMs: 0, runId: "run-1" }));

    expect(events[0]).toEqual({ type: "start", runId: "run-1" });
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
    expect(tokenTexts(events).join("")).toBe(buildMockReply("hello"));
  });

  it("ends with exactly one terminal event", async () => {
    const events = await collect(runMockAgent({ prompt: "hello" }, { delayMs: 0 }));
    const terminal = events.filter((e) => e.type === "done" || e.type === "error");

    expect(terminal).toHaveLength(1);
    expect(events.at(-1)).toBe(terminal[0]);
  });

  it("stops with done/aborted when the signal aborts between events", async () => {
    const controller = new AbortController();
    const events: AgentEvent[] = [];

    for await (const event of runMockAgent(
      { prompt: "hello" },
      { delayMs: 0, signal: controller.signal },
    )) {
      events.push(event);
      if (tokenTexts(events).length === 2) controller.abort();
    }

    expect(tokenTexts(events)).toHaveLength(2);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });

  it("wakes up from its delay and clears the timer when aborted", async () => {
    jest.useFakeTimers();
    const controller = new AbortController();
    const agent = runMockAgent({ prompt: "hello" }, { delayMs: 10_000, signal: controller.signal });

    await agent.next();
    const pending = agent.next();
    expect(jest.getTimerCount()).toBe(1);

    controller.abort();

    expect(jest.getTimerCount()).toBe(0);
    expect((await pending).value).toEqual({ type: "done", reason: "aborted" });
  });

  it("sends no tokens when the signal is already aborted", async () => {
    const events = await collect(
      runMockAgent({ prompt: "hello" }, { delayMs: 0, signal: AbortSignal.abort() }),
    );

    expect(events.map((e) => e.type)).toEqual(["start", "done"]);
  });

  it("reports a failure as an error event and stops", async () => {
    const events = await collect(
      runMockAgent({ prompt: "hello" }, { delayMs: 0, failAfterTokens: 2 }),
    );

    expect(tokenTexts(events)).toHaveLength(2);
    expect(events.at(-1)).toMatchObject({ type: "error", code: "agent_failed" });
    expect(events.map((e) => e.type)).not.toContain("done");
  });
});
