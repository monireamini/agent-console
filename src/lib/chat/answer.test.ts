/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { applyEvent, stopAnswer, type Answer } from "./answer";

const empty: Answer = { text: "", status: "streaming" };

const toolRunning: AgentEvent[] = [
  { type: "step_start", stepId: "s1", agent: "worker", label: "Work" },
  { type: "tool_call", callId: "c1", stepId: "s1", name: "calculator", args: {} },
];

const fold = (events: AgentEvent[]) => events.reduce(applyEvent<Answer>, empty);

describe("applyEvent", () => {
  it("builds the answer from tokens and keeps step text apart", () => {
    const answer = fold([
      ...toolRunning,
      { type: "token", text: "note", stepId: "s1" },
      { type: "token", text: "Hel" },
      { type: "token", text: "lo" },
      { type: "done", reason: "complete" },
    ]);

    expect(answer).toMatchObject({ text: "Hello", status: "done" });
    expect(answer.steps?.[0]?.text).toBe("note");
  });

  it("puts a tool result on its call", () => {
    const answer = fold([
      ...toolRunning,
      { type: "tool_result", callId: "c1", ok: true, output: "4" },
    ]);

    expect(answer.steps?.[0]?.toolCalls[0]).toMatchObject({ status: "success", output: "4" });
  });

  it("closes what was running when the answer fails", () => {
    const answer = fold([
      ...toolRunning,
      { type: "error", code: "agent_crashed", message: "Crashed.", retryable: true },
    ]);

    expect(answer).toMatchObject({ status: "error", errorMessage: "Crashed.", retryable: true });
    expect(answer.steps?.[0]?.status).toBe("stopped");
    expect(answer.steps?.[0]?.toolCalls[0]?.status).toBe("stopped");
  });

  it("treats an aborted run like a stop", () => {
    const aborted = fold([...toolRunning, { type: "done", reason: "aborted" }]);

    expect(aborted).toEqual(stopAnswer(fold(toolRunning)));
  });

  it("does not change the answer it was given", () => {
    applyEvent(empty, { type: "token", text: "Hi" });

    expect(empty).toEqual({ text: "", status: "streaming" });
  });
});
