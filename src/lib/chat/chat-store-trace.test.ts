/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import {
  createChatStore,
  selectLatestSteps,
  type AssistantMessage,
  type ChatStoreDeps,
} from "./chat-store";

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
const stepStart: AgentEvent = {
  type: "step_start",
  stepId: "s1",
  agent: "worker",
  label: "Using the calculator",
};
const toolCall: AgentEvent = {
  type: "tool_call",
  callId: "c1",
  stepId: "s1",
  name: "calculator",
  args: { expression: "2+2" },
};
const toolResult: AgentEvent = { type: "tool_result", callId: "c1", ok: true, output: "4" };
const stepEnd: AgentEvent = { type: "step_end", stepId: "s1" };
const complete: AgentEvent = { type: "done", reason: "complete" };

describe("chat store: trace", () => {
  it("builds steps with their tool calls from trace events", async () => {
    const store = createTestStore(
      fromList([
        start,
        stepStart,
        toolCall,
        toolResult,
        stepEnd,
        { type: "token", text: "The answer is 4." },
        complete,
      ]),
    );

    await store.getState().send("what is 2+2");

    expect(lastAssistant(store)).toEqual({
      id: "id-2",
      role: "assistant",
      text: "The answer is 4.",
      status: "done",
      steps: [
        {
          stepId: "s1",
          agent: "worker",
          label: "Using the calculator",
          status: "done",
          toolCalls: [
            {
              callId: "c1",
              name: "calculator",
              args: { expression: "2+2" },
              status: "success",
              output: "4",
            },
          ],
        },
      ],
    });
  });

  it("marks a failed tool call as failed and keeps its output", async () => {
    const store = createTestStore(
      fromList([
        start,
        stepStart,
        toolCall,
        { type: "tool_result", callId: "c1", ok: false, output: "Division by zero" },
        stepEnd,
        complete,
      ]),
    );

    await store.getState().send("what is 5/0");

    expect(lastAssistant(store).steps?.[0]?.toolCalls[0]).toMatchObject({
      status: "failed",
      output: "Division by zero",
    });
  });

  it("shows a running step and a running call before the result arrives", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const store = createTestStore(async function* () {
      yield start;
      yield stepStart;
      yield toolCall;
      await gate;
      yield toolResult;
      yield stepEnd;
      yield complete;
    });

    const sending = store.getState().send("what is 2+2");
    await nextTick();

    expect(lastAssistant(store).steps?.[0]?.status).toBe("running");
    expect(lastAssistant(store).steps?.[0]?.toolCalls[0]?.status).toBe("running");

    release();
    await sending;

    expect(lastAssistant(store).steps?.[0]?.toolCalls[0]?.status).toBe("success");
  });

  it("ignores trace events with ids it does not know", async () => {
    const store = createTestStore(
      fromList([
        start,
        stepStart,
        { type: "tool_call", callId: "c9", stepId: "nope", name: "calculator", args: {} },
        { type: "tool_result", callId: "nope", ok: true, output: "1" },
        { type: "step_end", stepId: "nope" },
        stepEnd,
        complete,
      ]),
    );

    await store.getState().send("hi");

    expect(lastAssistant(store).steps).toEqual([
      {
        stepId: "s1",
        agent: "worker",
        label: "Using the calculator",
        status: "done",
        toolCalls: [],
      },
    ]);
  });

  it("stops a call that never got a result when the run is aborted", async () => {
    const store = createTestStore(
      fromList([start, stepStart, toolCall, stepEnd, { type: "done", reason: "aborted" }]),
    );

    await store.getState().send("what is 2+2");

    expect(lastAssistant(store).status).toBe("stopped");
    expect(lastAssistant(store).steps).toEqual([
      {
        stepId: "s1",
        agent: "worker",
        label: "Using the calculator",
        status: "done",
        toolCalls: [
          { callId: "c1", name: "calculator", args: { expression: "2+2" }, status: "stopped" },
        ],
      },
    ]);
  });

  it("stops a running step and call when the connection drops", async () => {
    const store = createTestStore(fromList([start, stepStart, toolCall]));

    await store.getState().send("what is 2+2");

    expect(lastAssistant(store)).toMatchObject({
      status: "error",
      errorMessage: "The connection closed before the answer was finished.",
    });
    expect(lastAssistant(store).steps?.[0]?.status).toBe("stopped");
    expect(lastAssistant(store).steps?.[0]?.toolCalls[0]?.status).toBe("stopped");
  });

  it("stops a running step and call when the user presses stop", async () => {
    const store = createTestStore(async function* (_prompt, signal) {
      yield start;
      yield stepStart;
      yield toolCall;
      await untilAborted(signal);
    });

    const sending = store.getState().send("what is 2+2");
    await nextTick();
    store.getState().stop();
    await sending;

    expect(lastAssistant(store).status).toBe("stopped");
    expect(lastAssistant(store).steps?.[0]?.status).toBe("stopped");
    expect(lastAssistant(store).steps?.[0]?.toolCalls[0]?.status).toBe("stopped");
  });
});

describe("selectLatestSteps", () => {
  it("returns the steps of the last assistant message", async () => {
    const store = createTestStore(fromList([start, stepStart, stepEnd, complete]));

    await store.getState().send("hi");

    expect(selectLatestSteps(store.getState())).toBe(lastAssistant(store).steps);
  });

  it("returns the same empty array every time when there are no steps", () => {
    expect(selectLatestSteps({ messages: [] })).toEqual([]);
    expect(selectLatestSteps({ messages: [] })).toBe(selectLatestSteps({ messages: [] }));
  });
});
