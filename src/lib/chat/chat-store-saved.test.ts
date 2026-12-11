/**
 * @jest-environment node
 */
import type { streamChat } from "@/lib/agent/chat-client";
import { createChatStore, type SavedChat } from "./chat-store";

const saved: SavedChat = {
  id: "c1",
  exchanges: [
    {
      id: "e1",
      prompt: "Hi",
      answer: { text: "", status: "error", errorMessage: "Busy.", retryable: true },
    },
  ],
};

function setup() {
  const calls: Parameters<typeof streamChat>[] = [];
  const stream: typeof streamChat = async function* (...args) {
    calls.push(args);
    yield { type: "done", reason: "complete" };
  };
  const store = createChatStore({ streamChat: stream, createId: () => "new" }, saved);
  return { calls, store };
}

describe("chat store with saved history", () => {
  it("starts with the saved messages, also as its server snapshot", () => {
    const { store } = setup();

    expect(store.getInitialState().messages).toMatchObject([
      { role: "user", text: "Hi" },
      { id: "e1", role: "assistant", status: "error" },
    ]);
    expect(store.getState().conversationId).toBe("c1");
  });

  it("retries a saved answer with its exchange id as the key", async () => {
    const { calls, store } = setup();

    await store.getState().retry("e1");

    expect(calls[0]?.[2]).toMatchObject({ idempotencyKey: "e1", conversationId: "c1" });
  });
});
