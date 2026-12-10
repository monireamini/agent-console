import { create } from "zustand";
import { streamChat as defaultStreamChat } from "@/lib/agent/chat-client";
import { ChatRequestError } from "@/lib/agent/chat-error";
import {
  isTerminalEvent,
  type AgentErrorEvent,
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
  // Only set on an error that may be tried again.
  retryable?: boolean;
  // The server's id of the latest attempt, to find it in the logs.
  requestId?: string;
  // How many times this answer was requested. Missing means once.
  attempts?: number;
  steps?: TraceStep[];
};

export type ChatMessage = UserMessage | AssistantMessage;

export type ChatState = {
  messages: ChatMessage[];
  send: (prompt: string) => Promise<void>;
  retry: (messageId: string) => Promise<void>;
  stop: () => void;
};

export type ChatStoreDeps = {
  streamChat: typeof defaultStreamChat;
  createId: () => string;
  // The rest have defaults. Tests replace them to control keys and time.
  createKey?: () => string;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  random?: () => number;
};

export const MAX_AUTO_RETRIES = 2;
const BASE_DELAY_MS = 500;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    }
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish);
  });
}

export function selectIsStreaming(state: Pick<ChatState, "messages">): boolean {
  const last = state.messages.at(-1);
  return last?.role === "assistant" && last.status === "streaming";
}

// The id of the answer that can be retried: only the last message, so history stays in order.
export function selectRetryableId(state: Pick<ChatState, "messages">): string | null {
  const last = state.messages.at(-1);
  return last?.role === "assistant" && last.status === "error" && last.retryable ? last.id : null;
}

export function selectLatestRequestId(state: Pick<ChatState, "messages">): string | null {
  const last = state.messages.at(-1);
  return last?.role === "assistant" ? (last.requestId ?? null) : null;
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
  // One key per answer. Nothing renders it, so it is not part of the state.
  const keys = new Map<string, string>();
  const createKey = deps.createKey ?? (() => crypto.randomUUID());
  const sleep = deps.sleep ?? wait;
  const random = deps.random ?? Math.random;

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
            ...(event.retryable && { retryable: true }),
            ...closeTrace(message),
          }));
          break;
        default:
          return assertNever(event);
      }
    }

    function markStopped(id: string) {
      patchAssistant(id, (message) => ({ status: "stopped", ...closeTrace(message) }));
    }

    // One request. A failure is returned, not applied, so the caller can retry first.
    async function attempt(id: string, prompt: string, signal: AbortSignal) {
      let failure: AgentErrorEvent | null = null;
      let finished = false;
      // True once something arrived that the user can see.
      let progressed = false;
      const fail = (message: string, retryable: boolean): AgentErrorEvent => ({
        type: "error",
        code: "client",
        message,
        retryable,
      });

      try {
        const events = deps.streamChat(prompt, signal, {
          idempotencyKey: keys.get(id),
          onRequestId: (requestId) => patchAssistant(id, () => ({ requestId })),
        });
        for await (const event of events) {
          if (isTerminalEvent(event)) finished = true;
          if (event.type === "error") {
            failure = event;
            continue;
          }
          if (event.type !== "start") progressed = true;
          applyEvent(id, event);
        }
        if (!finished) {
          if (signal.aborted) markStopped(id);
          else failure = fail("The connection closed before the answer was finished.", true);
        }
      } catch (caught) {
        if (signal.aborted) {
          markStopped(id);
        } else {
          failure = fail(
            caught instanceof Error ? caught.message : "Something went wrong.",
            caught instanceof ChatRequestError && caught.retryable,
          );
        }
      }

      return { failure, progressed };
    }

    async function run(id: string, prompt: string) {
      const abort = new AbortController();
      controller = abort;
      try {
        for (let retries = 0; ; retries += 1) {
          const { failure, progressed } = await attempt(id, prompt, abort.signal);
          if (!failure) return;

          // Never retry on our own once the user has seen part of the answer.
          if (!failure.retryable || progressed || retries === MAX_AUTO_RETRIES) {
            applyEvent(id, failure);
            return;
          }

          // Exponential backoff with full jitter.
          await sleep(random() * BASE_DELAY_MS * 2 ** retries, abort.signal);
          if (abort.signal.aborted) {
            markStopped(id);
            return;
          }
          patchAssistant(id, (message) => ({
            attempts: (message.attempts ?? 1) + 1,
            requestId: undefined,
          }));
        }
      } finally {
        if (controller === abort) controller = null;
      }
    }

    return {
      messages: [],

      send: async (prompt) => {
        const text = prompt.trim();
        if (text === "" || selectIsStreaming(get())) return;

        const userId = deps.createId();
        const assistantId = deps.createId();
        keys.set(assistantId, createKey());

        set((state) => ({
          messages: [
            ...state.messages,
            { id: userId, role: "user", text },
            { id: assistantId, role: "assistant", text: "", status: "streaming" },
          ],
        }));

        await run(assistantId, text);
      },

      retry: async (messageId) => {
        const { messages } = get();
        const failed = messages.at(-1);
        const question = messages.at(-2);
        if (selectRetryableId(get()) !== messageId) return;
        if (failed?.role !== "assistant" || question?.role !== "user") return;

        // A clean answer replaces the failed one. The key stays the same.
        const fresh: AssistantMessage = {
          id: messageId,
          role: "assistant",
          text: "",
          status: "streaming",
          attempts: (failed.attempts ?? 1) + 1,
        };
        set({ messages: [...messages.slice(0, -1), fresh] });

        await run(messageId, question.text);
      },

      stop: () => {
        controller?.abort();
      },
    };
  });
}

export const useChatStore = createChatStore();
