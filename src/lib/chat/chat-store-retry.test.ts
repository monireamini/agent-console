/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { createChatStore, selectRetryableId, type ChatStoreDeps } from "./chat-store";

const start: AgentEvent = { type: "start", runId: "r1" };
const token: AgentEvent = { type: "token", text: "Hello" };
const done: AgentEvent = { type: "done", reason: "complete" };
const busy: AgentEvent = { type: "error", code: "busy", message: "Busy.", retryable: true };
const refused: AgentEvent = { type: "error", code: "no", message: "No.", retryable: false };

// Each call of streamChat plays the next list of events.
function script(...attempts: AgentEvent[][]) {
  const keys: (string | undefined)[] = [];
  const streamChat: ChatStoreDeps["streamChat"] = async function* (_prompt, _signal, options) {
    keys.push(options?.idempotencyKey);
    options?.onRequestId?.(`req-${keys.length}`);
    yield* attempts[keys.length - 1] ?? [];
  };
  return { streamChat, keys };
}

function createTestStore(streamChat: ChatStoreDeps["streamChat"], onSleep?: () => void) {
  let ids = 0;
  let keys = 0;
  const delays: number[] = [];
  const store = createChatStore({
    streamChat,
    createId: () => `id-${(ids += 1)}`,
    createKey: () => `key-${(keys += 1)}`,
    random: () => 0.5,
    sleep: async (ms) => {
      delays.push(ms);
      onSleep?.();
    },
  });
  return { store, delays, last: () => store.getState().messages.at(-1) };
}

describe("chat store retries", () => {
  it("retries with the same key when nothing has arrived", async () => {
    const { streamChat, keys } = script([start, busy], [start, token, done]);
    const { store, delays, last } = createTestStore(streamChat);

    await store.getState().send("hi");

    expect(last()).toMatchObject({ status: "done", text: "Hello", attempts: 2 });
    expect(keys).toEqual(["key-1", "key-1"]);
    expect(delays).toEqual([250]);
  });

  it("gives up after two automatic retries, waiting longer each time", async () => {
    const { streamChat, keys } = script([busy], [busy], [busy]);
    const { store, delays, last } = createTestStore(streamChat);

    await store.getState().send("hi");

    expect(keys).toHaveLength(3);
    expect(delays).toEqual([250, 500]);
    expect(last()).toMatchObject({ status: "error", retryable: true, requestId: "req-3" });
  });

  it("does not retry by itself after text has arrived", async () => {
    const { streamChat, keys } = script([start, token, busy]);
    const { store } = createTestStore(streamChat);

    await store.getState().send("hi");

    expect(keys).toHaveLength(1);
    expect(selectRetryableId(store.getState())).toBe("id-2");
  });

  it("does not retry an error that is not retryable", async () => {
    const { streamChat, keys } = script([start, refused]);
    const { store } = createTestStore(streamChat);

    await store.getState().send("hi");
    await store.getState().retry("id-2");

    expect(keys).toHaveLength(1);
    expect(selectRetryableId(store.getState())).toBeNull();
  });

  it("replaces the failed answer on a manual retry", async () => {
    const { streamChat, keys } = script([token, busy], [token, done]);
    const { store, last } = createTestStore(streamChat);

    await store.getState().send("hi");
    await store.getState().retry("id-2");

    expect(store.getState().messages).toHaveLength(2);
    expect(last()).toMatchObject({ status: "done", text: "Hello", attempts: 2 });
    expect(keys).toEqual(["key-1", "key-1"]);
  });

  it("uses a new key for a new message", async () => {
    const { streamChat, keys } = script([done], [done]);
    const { store } = createTestStore(streamChat);

    await store.getState().send("one");
    await store.getState().send("two");

    expect(keys).toEqual(["key-1", "key-2"]);
  });

  it("retries when the connection closes before any answer", async () => {
    const { streamChat } = script([start], [done]);
    const { store, last } = createTestStore(streamChat);

    await store.getState().send("hi");

    expect(last()).toMatchObject({ status: "done", attempts: 2 });
  });

  it("stops while waiting for the next attempt", async () => {
    const { streamChat, keys } = script([busy], [done]);
    const { store, last } = createTestStore(streamChat, () => store.getState().stop());

    await store.getState().send("hi");

    expect(keys).toHaveLength(1);
    expect(last()).toMatchObject({ status: "stopped" });
  });
});
