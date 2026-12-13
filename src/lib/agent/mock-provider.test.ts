/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { createMockProvider } from "./mock-provider";

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

describe("createMockProvider", () => {
  it("turns the reviewer on", async () => {
    const events = await collect(
      createMockProvider().run({ prompt: "what is 2+2" }, { idempotencyKey: null }),
    );

    expect(events).toContainEqual(
      expect.objectContaining({ type: "step_start", agent: "reviewer" }),
    );
  });

  it("fails a -once command only the first time for a key", async () => {
    const provider = createMockProvider();
    const ask = () =>
      collect(provider.run({ prompt: "/busy-once hi" }, { idempotencyKey: "once" }));

    expect((await ask()).at(-1)).toMatchObject({ type: "error", code: "agent_busy" });
    expect((await ask()).at(-1)).toEqual({ type: "done", reason: "complete" });
  });
});
