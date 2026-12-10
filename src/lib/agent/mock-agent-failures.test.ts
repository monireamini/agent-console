/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { runMockAgent, type MockAgentOptions } from "./mock-agent";

async function run(prompt: string, failures?: MockAgentOptions["failures"]) {
  const events: AgentEvent[] = [];
  for await (const event of runMockAgent({ prompt }, { delayMs: 0, failures })) {
    events.push(event);
  }
  return events;
}

function types(events: AgentEvent[]) {
  return events.map((event) => event.type);
}

describe("mock agent failure commands", () => {
  it("ignores the commands unless failures are turned on", async () => {
    const events = await run("/fail please");

    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("/busy-once fails right after start, only the first time for a key", async () => {
    const failures = { key: "k", failed: new Set<string>() };

    const first = await run("/busy-once hi", failures);
    const second = await run("/busy-once hi", failures);

    expect(types(first)).toEqual(["start", "error"]);
    expect(first.at(-1)).toMatchObject({ code: "agent_busy", retryable: true });
    expect(second.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("/crash-once fails after two tokens, only the first time for a key", async () => {
    const failures = { key: "k", failed: new Set<string>() };

    const first = await run("/crash-once hi", failures);
    const second = await run("/crash-once hi", failures);

    expect(types(first)).toEqual(["start", "token", "token", "error"]);
    expect(first.at(-1)).toMatchObject({ code: "agent_crashed", retryable: true });
    expect(second.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("fails every time without a key", async () => {
    const failures = { key: null, failed: new Set<string>() };

    await run("/crash-once hi", failures);
    const second = await run("/crash-once hi", failures);

    expect(second.at(-1)).toMatchObject({ code: "agent_crashed" });
  });

  it("/fail fails every time and cannot be retried", async () => {
    const failures = { key: "k", failed: new Set<string>() };

    await run("/fail hi", failures);
    const second = await run("/fail hi", failures);

    expect(second.at(-1)).toMatchObject({ code: "agent_refused", retryable: false });
  });

  it("only reads a command at the start of the prompt", async () => {
    const events = await run("what does /fail do", { key: null, failed: new Set() });

    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
  });
});
