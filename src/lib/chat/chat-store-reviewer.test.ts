/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { createChatStore, type AssistantMessage, type ChatStoreDeps } from "./chat-store";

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

function lastAssistant(store: ReturnType<typeof createTestStore>): AssistantMessage {
  const message = store.getState().messages.at(-1);
  if (message?.role !== "assistant") throw new Error("Expected an assistant message.");
  return message;
}

const start: AgentEvent = { type: "start", runId: "r1" };
const workerStart: AgentEvent = {
  type: "step_start",
  stepId: "s1",
  agent: "worker",
  label: "Using the calculator",
};
const workerEnd: AgentEvent = { type: "step_end", stepId: "s1" };
const reviewerStart: AgentEvent = {
  type: "step_start",
  stepId: "s2",
  agent: "reviewer",
  label: "Checking the answer",
};
const reviewerEnd: AgentEvent = { type: "step_end", stepId: "s2" };
const complete: AgentEvent = { type: "done", reason: "complete" };

describe("chat store: reviewer", () => {
  it("keeps the reviewer's text in its step and out of the answer", async () => {
    const store = createTestStore(
      fromList([
        start,
        workerStart,
        workerEnd,
        { type: "token", text: "The answer is 4." },
        reviewerStart,
        { type: "token", text: "Checked it.", stepId: "s2" },
        reviewerEnd,
        complete,
      ]),
    );

    await store.getState().send("what is 2+2");

    expect(lastAssistant(store).text).toBe("The answer is 4.");
    expect(lastAssistant(store).steps?.map((step) => [step.agent, step.status, step.text])).toEqual(
      [
        ["worker", "done", undefined],
        ["reviewer", "done", "Checked it."],
      ],
    );
  });

  it("ignores a token for a step it does not know", async () => {
    const store = createTestStore(
      fromList([
        start,
        workerStart,
        { type: "token", text: "lost", stepId: "nope" },
        workerEnd,
        complete,
      ]),
    );

    await store.getState().send("hi");

    expect(lastAssistant(store).text).toBe("");
    expect(lastAssistant(store).steps?.[0]?.text).toBeUndefined();
  });

  it("stops the reviewer step and keeps its text so far when the user presses stop", async () => {
    const store = createTestStore(async function* (_prompt, signal) {
      yield start;
      yield workerStart;
      yield workerEnd;
      yield reviewerStart;
      yield { type: "token", text: "Checking", stepId: "s2" };
      await untilAborted(signal);
    });

    const sending = store.getState().send("what is 2+2");
    await nextTick();
    store.getState().stop();
    await sending;

    expect(lastAssistant(store).status).toBe("stopped");
    expect(lastAssistant(store).steps?.[0]?.status).toBe("done");
    expect(lastAssistant(store).steps?.[1]).toMatchObject({ status: "stopped", text: "Checking" });
  });
});
