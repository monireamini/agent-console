import { create } from "zustand";
import { streamChat as defaultStreamChat } from "@/lib/agent/chat-client";
import {
  isTerminalEvent,
  type AgentEvent,
  type AgentName,
  type ToolArgs,
} from "@/lib/agent/events";
import { assertNever } from "@/lib/assert-never";

export type AssistantStatus = "streaming" | "done" | "stopped" | "error";

export type ToolCallStatus = "running" | "success" | "failed" | "stopped";

export type ToolCall = {
  callId: string;
  name: string;
  args: ToolArgs;
  status: ToolCallStatus;
  output?: string;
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

export type UserMessage = { id: string; role: "user"; text: string };

export type AssistantMessage = {
  id: string;
  role: "assistant";
  text: string;
  status: AssistantStatus;
  errorMessage?: string;
  steps?: TraceStep[];
};

export type ChatMessage = UserMessage | AssistantMessage;

export type ChatState = {
  messages: ChatMessage[];
  send: (prompt: string) => Promise<void>;
  stop: () => void;
};

export type ChatStoreDeps = {
  streamChat: typeof defaultStreamChat;
  createId: () => string;
};

export function selectIsStreaming(state: Pick<ChatState, "messages">): boolean {
  const last = state.messages.at(-1);
  return last?.role === "assistant" && last.status === "streaming";
}

const NO_STEPS: TraceStep[] = [];

export function selectLatestSteps(state: Pick<ChatState, "messages">): TraceStep[] {
  const last = state.messages.at(-1);
  return last?.role === "assistant" ? (last.steps ?? NO_STEPS) : NO_STEPS;
}

function changeStep(
  steps: TraceStep[] | undefined,
  stepId: string,
  change: (step: TraceStep) => TraceStep,
): Partial<AssistantMessage> {
  if (!steps?.some((step) => step.stepId === stepId)) return {};
  return { steps: steps.map((step) => (step.stepId === stepId ? change(step) : step)) };
}

function closeTrace(message: AssistantMessage): Partial<AssistantMessage> {
  if (!message.steps) return {};
  return {
    steps: message.steps.map((step): TraceStep => ({
      ...step,
      status: step.status === "running" ? "stopped" : step.status,
      toolCalls: step.toolCalls.map((call): ToolCall =>
        call.status === "running" ? { ...call, status: "stopped" } : call,
      ),
    })),
  };
}

export function createChatStore(
  deps: ChatStoreDeps = { streamChat: defaultStreamChat, createId: () => crypto.randomUUID() },
) {
  let controller: AbortController | null = null;

  return create<ChatState>()((set, get) => {
    function patchAssistant(
      id: string,
      patch: (message: AssistantMessage) => Partial<AssistantMessage>,
    ) {
      set((state) => ({
        messages: state.messages.map((message) =>
          message.role === "assistant" && message.id === id
            ? { ...message, ...patch(message) }
            : message,
        ),
      }));
    }

    function applyEvent(id: string, event: AgentEvent) {
      switch (event.type) {
        case "start":
          break;
        case "step_start":
          patchAssistant(id, (message) => ({
            steps: [
              ...(message.steps ?? []),
              {
                stepId: event.stepId,
                agent: event.agent,
                label: event.label,
                status: "running",
                toolCalls: [],
              },
            ],
          }));
          break;
        case "step_end":
          patchAssistant(id, (message) =>
            changeStep(message.steps, event.stepId, (step) => ({ ...step, status: "done" })),
          );
          break;
        case "tool_call":
          patchAssistant(id, (message) =>
            changeStep(message.steps, event.stepId, (step) => ({
              ...step,
              toolCalls: [
                ...step.toolCalls,
                { callId: event.callId, name: event.name, args: event.args, status: "running" },
              ],
            })),
          );
          break;
        case "tool_result":
          patchAssistant(id, (message) => {
            const owner = message.steps?.find((step) =>
              step.toolCalls.some((call) => call.callId === event.callId),
            );
            if (!owner) return {};
            return changeStep(message.steps, owner.stepId, (step) => ({
              ...step,
              toolCalls: step.toolCalls.map((call): ToolCall =>
                call.callId === event.callId
                  ? { ...call, status: event.ok ? "success" : "failed", output: event.output }
                  : call,
              ),
            }));
          });
          break;
        case "token": {
          const { stepId } = event;
          if (stepId === undefined) {
            patchAssistant(id, (message) => ({ text: message.text + event.text }));
          } else {
            patchAssistant(id, (message) =>
              changeStep(message.steps, stepId, (step) => ({
                ...step,
                text: (step.text ?? "") + event.text,
              })),
            );
          }
          break;
        }
        case "done":
          patchAssistant(id, (message) =>
            event.reason === "aborted"
              ? { status: "stopped", ...closeTrace(message) }
              : { status: "done" },
          );
          break;
        case "error":
          patchAssistant(id, (message) => ({
            status: "error",
            errorMessage: event.message,
            ...closeTrace(message),
          }));
          break;
        default:
          return assertNever(event);
      }
    }

    return {
      messages: [],

      send: async (prompt) => {
        const text = prompt.trim();
        if (text === "" || selectIsStreaming(get())) return;

        const userId = deps.createId();
        const assistantId = deps.createId();
        const abort = new AbortController();
        controller = abort;

        set((state) => ({
          messages: [
            ...state.messages,
            { id: userId, role: "user", text },
            { id: assistantId, role: "assistant", text: "", status: "streaming" },
          ],
        }));

        let sawTerminalEvent = false;
        try {
          for await (const event of deps.streamChat(text, abort.signal)) {
            if (isTerminalEvent(event)) sawTerminalEvent = true;
            applyEvent(assistantId, event);
          }
          if (!sawTerminalEvent) {
            patchAssistant(assistantId, (message) => ({
              status: "error",
              errorMessage: "The connection closed before the answer was finished.",
              ...closeTrace(message),
            }));
          }
        } catch (caught) {
          patchAssistant(assistantId, (message) =>
            abort.signal.aborted
              ? { status: "stopped", ...closeTrace(message) }
              : {
                  status: "error",
                  errorMessage: caught instanceof Error ? caught.message : "Something went wrong.",
                  ...closeTrace(message),
                },
          );
        } finally {
          if (controller === abort) controller = null;
        }
      },

      stop: () => {
        controller?.abort();
      },
    };
  });
}

export const useChatStore = createChatStore();
