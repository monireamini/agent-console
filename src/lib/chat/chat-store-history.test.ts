/**
 * @jest-environment node
 */
import type { streamChat } from "@/lib/agent/chat-client";
import { createChatStore } from "./chat-store";

function setup() {
  const calls: Parameters<typeof streamChat>[] = [];
  const stream: typeof streamChat = async function* (...args) {
    calls.push(args);
    yield { type: "done", reason: "complete" };
  };
  let id = 0;
  const store = createChatStore({ streamChat: stream, createId: () => `m${++id}` });
  return { calls, store };
}

describe("chat store and conversations", () => {
  it("sends the id of the open conversation", async () => {
    const { calls, store } = setup();
    store.setState({ conversationId: "c1" });

    await store.getState().send("Hi");

    expect(calls[0]?.[2]).toMatchObject({ conversationId: "c1" });
  });

  it("sends no id when none is open", async () => {
    const { calls, store } = setup();

    await store.getState().send("Hi");

    expect(calls[0]?.[2]).not.toHaveProperty("conversationId");
  });
});
