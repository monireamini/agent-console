/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { createChatStore, selectIsStreaming, type ChatStoreDeps } from "./chat-store";

function createTestStore(streamChat: ChatStoreDeps["streamChat"]) {
  let count = 0;
  return createChatStore({
    streamChat,
    createId: () => {
      count += 1;
      return `id-${count}`;
    },
  });
}

function fromList(list: AgentEvent[]) {
  return async function* () {
    for (const event of list) {
      yield event;
    }
  };
}

function untilAborted(signal?: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  });
}

function nextTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("chat store", () => {
  it("adds the user message and streams the answer into one assistant message", async () => {
    const store = createTestStore(
      fromList([
        { type: "start", runId: "r1" },
        { type: "token", text: "Hello " },
        { type: "token", text: "world" },
        { type: "done", reason: "complete" },
      ]),
    );

    await store.getState().send("  hi  ");

    expect(store.getState().messages).toEqual([
      { id: "id-1", role: "user", text: "hi" },
      { id: "id-2", role: "assistant", text: "Hello world", status: "done" },
    ]);
  });

  it("shows partial text while the answer is still streaming", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const store = createTestStore(async function* () {
      yield { type: "token", text: "Hel" };
      await gate;
      yield { type: "token", text: "lo" };
      yield { type: "done", reason: "complete" };
    });

    const pending = store.getState().send("hi");
    await nextTick();

    expect(selectIsStreaming(store.getState())).toBe(true);
    expect(store.getState().messages.at(-1)).toMatchObject({ text: "Hel", status: "streaming" });

    release();
    await pending;

    expect(selectIsStreaming(store.getState())).toBe(false);
    expect(store.getState().messages.at(-1)).toMatchObject({ text: "Hello", status: "done" });
  });

  it("ignores an empty prompt", async () => {
    const streamChat = jest.fn(fromList([]));
    const store = createTestStore(streamChat);

    await store.getState().send("   ");

    expect(store.getState().messages).toEqual([]);
    expect(streamChat).toHaveBeenCalledTimes(0);
  });

  it("ignores a new prompt while an answer is streaming", async () => {
    const streamChat = jest.fn(async function* (_prompt: string, signal?: AbortSignal) {
      yield { type: "token", text: "partial" } as const;
      await untilAborted(signal);
    });
    const store = createTestStore(streamChat);

    const first = store.getState().send("one");
    await nextTick();
    await store.getState().send("two");
    store.getState().stop();
    await first;

    expect(streamChat).toHaveBeenCalledTimes(1);
    expect(store.getState().messages).toHaveLength(2);
  });

  it("marks the answer as stopped when stop() is called", async () => {
    const store = createTestStore(async function* (_prompt, signal) {
      yield { type: "token", text: "partial" };
      await untilAborted(signal);
    });

    const pending = store.getState().send("hi");
    await nextTick();
    store.getState().stop();
    await pending;

    expect(store.getState().messages.at(-1)).toMatchObject({ text: "partial", status: "stopped" });
    expect(selectIsStreaming(store.getState())).toBe(false);
  });

  it("treats a done event with reason aborted as stopped", async () => {
    const store = createTestStore(fromList([{ type: "done", reason: "aborted" }]));

    await store.getState().send("hi");

    expect(store.getState().messages.at(-1)).toMatchObject({ status: "stopped" });
  });

  it("shows an error event as an error message", async () => {
    const store = createTestStore(
      fromList([
        { type: "token", text: "Half" },
        { type: "error", code: "agent_failed", message: "The agent failed." },
      ]),
    );

    await store.getState().send("hi");

    expect(store.getState().messages.at(-1)).toMatchObject({
      text: "Half",
      status: "error",
      errorMessage: "The agent failed.",
    });
  });

  it("reports a stream that ends without a terminal event", async () => {
    const store = createTestStore(fromList([{ type: "token", text: "Half" }]));

    await store.getState().send("hi");

    expect(store.getState().messages.at(-1)).toMatchObject({
      status: "error",
      errorMessage: "The connection closed before the answer was finished.",
    });
  });

  it("reports a request that fails before streaming starts", async () => {
    const store = createTestStore(async function* () {
      yield* [] as AgentEvent[];
      throw new Error("prompt must not be empty.");
    });

    await store.getState().send("hi");

    expect(store.getState().messages.at(-1)).toMatchObject({
      status: "error",
      errorMessage: "prompt must not be empty.",
    });
  });

  it("keeps earlier messages when a new prompt is sent", async () => {
    const store = createTestStore(
      fromList([
        { type: "token", text: "ok" },
        { type: "done", reason: "complete" },
      ]),
    );

    await store.getState().send("one");
    await store.getState().send("two");

    expect(store.getState().messages.map((message) => message.id)).toEqual([
      "id-1",
      "id-2",
      "id-3",
      "id-4",
    ]);
  });
});

describe("selectIsStreaming", () => {
  it("is true only when the last message is an answer that is still streaming", () => {
    const user = { id: "u", role: "user", text: "hi" } as const;
    const streaming = { id: "a", role: "assistant", text: "", status: "streaming" } as const;
    const done = { id: "a", role: "assistant", text: "x", status: "done" } as const;

    expect(selectIsStreaming({ messages: [] })).toBe(false);
    expect(selectIsStreaming({ messages: [user] })).toBe(false);
    expect(selectIsStreaming({ messages: [user, streaming] })).toBe(true);
    expect(selectIsStreaming({ messages: [user, done] })).toBe(false);
  });
});
