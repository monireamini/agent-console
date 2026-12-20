// How one answer changes when an agent event arrives. Pure functions, no store and no React,
// so the browser (live chat) and the server (saved history) can share them.
import type { AgentEvent, AgentName, ProviderInfo, Source, ToolArgs } from "@/lib/agent/events";
import { assertNever } from "@/lib/assert-never";

export type AssistantStatus = "streaming" | "done" | "stopped" | "error";

export type ToolCallStatus = "running" | "success" | "failed" | "stopped";

export type ToolCall = {
  callId: string;
  name: string;
  args: ToolArgs;
  status: ToolCallStatus;
  output?: string;
  sources?: Source[];
};

export type StepStatus = "running" | "done" | "stopped";

export type TraceStep = {
  stepId: string;
  agent: AgentName;
  label: string;
  status: StepStatus;
  toolCalls: ToolCall[];
  // What the step wrote itself, for example the reviewer's note.
  text?: string;
};

export type Answer = {
  text: string;
  status: AssistantStatus;
  errorMessage?: string;
  // Only set on an error that may be tried again.
  retryable?: boolean;
  steps?: TraceStep[];
  // Who answered. Only set when the stream said so.
  provider?: ProviderInfo;
};

function changeStep<T extends Answer>(
  answer: T,
  stepId: string,
  change: (step: TraceStep) => TraceStep,
): T {
  if (!answer.steps?.some((step) => step.stepId === stepId)) return answer;
  return {
    ...answer,
    steps: answer.steps.map((step) => (step.stepId === stepId ? change(step) : step)),
  };
}

// Nothing can still be running once an answer has stopped or failed.
function closeTrace<T extends Answer>(answer: T): T {
  if (!answer.steps) return answer;
  return {
    ...answer,
    steps: answer.steps.map((step): TraceStep => ({
      ...step,
      status: step.status === "running" ? "stopped" : step.status,
      toolCalls: step.toolCalls.map((call): ToolCall =>
        call.status === "running" ? { ...call, status: "stopped" } : call,
      ),
    })),
  };
}

export function stopAnswer<T extends Answer>(answer: T): T {
  return closeTrace({ ...answer, status: "stopped" });
}

export function applyEvent<T extends Answer>(answer: T, event: AgentEvent): T {
  switch (event.type) {
    case "start":
      return event.provider ? { ...answer, provider: event.provider } : answer;
    case "step_start":
      return {
        ...answer,
        steps: [
          ...(answer.steps ?? []),
          {
            stepId: event.stepId,
            agent: event.agent,
            label: event.label,
            status: "running",
            toolCalls: [],
          },
        ],
      };
    case "step_end":
      return changeStep(answer, event.stepId, (step) => ({ ...step, status: "done" }));
    case "tool_call":
      return changeStep(answer, event.stepId, (step) => ({
        ...step,
        toolCalls: [
          ...step.toolCalls,
          { callId: event.callId, name: event.name, args: event.args, status: "running" },
        ],
      }));
    case "tool_result": {
      const owner = answer.steps?.find((step) =>
        step.toolCalls.some((call) => call.callId === event.callId),
      );
      if (!owner) return answer;
      return changeStep(answer, owner.stepId, (step) => ({
        ...step,
        toolCalls: step.toolCalls.map((call): ToolCall =>
          call.callId === event.callId
            ? {
                ...call,
                status: event.ok ? "success" : "failed",
                output: event.output,
                ...(event.sources && { sources: event.sources }),
              }
            : call,
        ),
      }));
    }
    case "token": {
      const { stepId } = event;
      if (stepId === undefined) return { ...answer, text: answer.text + event.text };
      return changeStep(answer, stepId, (step) => ({
        ...step,
        text: (step.text ?? "") + event.text,
      }));
    }
    case "done":
      return event.reason === "aborted" ? stopAnswer(answer) : { ...answer, status: "done" };
    case "error":
      return closeTrace({
        ...answer,
        status: "error",
        errorMessage: event.message,
        ...(event.retryable && { retryable: true }),
      });
    default:
      return assertNever(event);
  }
}
