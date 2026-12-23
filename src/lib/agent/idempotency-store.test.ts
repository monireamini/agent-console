/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import { createIdempotencyStore, recordRun, replayRun } from "./idempotency-store";

const complete: AgentEvent[] = [{ type: "done", reason: "complete" }];
const fatal: AgentEvent[] = [{ type: "error", code: "bad_input", message: "No." }];

describe("idempotency store", () => {
  it("runs a new key and reports it as in progress after that", () => {
    const store = createIdempotencyStore();

    expect(store.begin("k", "hello")).toEqual({ kind: "run" });
    expect(store.begin("k", "hello")).toEqual({ kind: "in_progress" });
  });

  it("refuses the same key with a different prompt", () => {
    const store = createIdempotencyStore();
    store.begin("k", "hello");

    expect(store.begin("k", "bye")).toEqual({ kind: "key_reused" });
  });

  it.each([
    ["a complete run", complete],
    ["a non-retryable error", fatal],
  ])("replays %s", (_name, events) => {
    const store = createIdempotencyStore();
    store.begin("k", "hello");
    store.finish("k", events);

    expect(store.begin("k", "hello")).toEqual({ kind: "replay", events });
  });

  it.each<[string, AgentEvent[]]>([
    ["an aborted run", [{ type: "done", reason: "aborted" }]],
    ["a retryable error", [{ type: "error", code: "busy", message: "Busy.", retryable: true }]],
    ["a run without a terminal event", [{ type: "start", runId: "r" }]],
  ])("forgets %s", (_name, events) => {
    const store = createIdempotencyStore();
    store.begin("k", "hello");
    store.finish("k", events);

    expect(store.begin("k", "hello")).toEqual({ kind: "run" });
  });

  it("forgets a stored result after it expires", () => {
    let time = 0;
    const store = createIdempotencyStore({ ttlMs: 1000, now: () => time });
    store.begin("k", "hello");
    store.finish("k", complete);

    time = 999;
    expect(store.begin("k", "hello").kind).toBe("replay");
    time = 1000;
    expect(store.begin("k", "hello").kind).toBe("run");
  });
});

describe("recordRun with a slow save", () => {
  it("ends only after onEnd has finished", async () => {
    let saved = false;
    const events: AgentEvent[] = [{ type: "done", reason: "complete" }];

    const run = recordRun(replayRun(events), async () => {
      await Promise.resolve();
      saved = true;
    });
    for await (const event of run) expect(event.type).toBe("done");

    expect(saved).toBe(true);
  });
});
