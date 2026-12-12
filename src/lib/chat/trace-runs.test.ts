/**
 * @jest-environment node
 */
import type { ChatMessage } from "./chat-store";
import { toTraceRuns } from "./trace-runs";

const step = {
  stepId: "s1",
  agent: "worker" as const,
  label: "Searching",
  status: "done" as const,
  toolCalls: [],
};

describe("toTraceRuns", () => {
  it("titles each run with the question before the answer", () => {
    const messages: ChatMessage[] = [
      { id: "u1", role: "user", text: "first" },
      { id: "a1", role: "assistant", text: "", status: "done", steps: [step] },
      { id: "u2", role: "user", text: "second" },
      { id: "a2", role: "assistant", text: "", status: "done", requestId: "r2" },
    ];

    expect(toTraceRuns(messages)).toEqual([
      { id: "a1", prompt: "first", steps: [step] },
      { id: "a2", prompt: "second", steps: [], requestId: "r2" },
    ]);
  });

  it("leaves out an answer with no steps and no request id", () => {
    const messages: ChatMessage[] = [
      { id: "u1", role: "user", text: "hi" },
      { id: "a1", role: "assistant", text: "Hello", status: "done" },
    ];

    expect(toTraceRuns(messages)).toEqual([]);
  });
});
