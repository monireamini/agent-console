import { create } from "zustand";
import { streamChat as defaultStreamChat } from "@/lib/agent/chat-client";
import { ChatRequestError } from "@/lib/agent/chat-error";
import { isTerminalEvent, type AgentErrorEvent, type AgentEvent } from "@/lib/agent/events";
import type { Exchange } from "@/lib/conversations/conversation-repository";
import { applyEvent, stopAnswer, type Answer } from "./answer";

export type { AssistantStatus, StepStatus, ToolCall, ToolCallStatus, TraceStep } from "./answer";

export type UserMessage = { id: string; role: "user"; text: string };

export type AssistantMessage = Answer & {
  id: string;
  role: "assistant";
  // The server's id of the latest attempt, to find it in the logs.
  requestId?: string;
  // How many times this answer was requested. Missing means once.
  attempts?: number;
};

export type ChatMessage = UserMessage | AssistantMessage;

export type ChatState = {
  messages: ChatMessage[];
  // The saved conversation on screen. Null means nothing is saved.
  conversationId: string | null;
  send: (prompt: string) => Promise<void>;
  retry: (messageId: string) => Promise<void>;
  stop: () => void;
};

// A saved conversation, as much of it as the store needs.
export type SavedChat = { id: string; exchanges: Exchange[] };

// The answer's id is the exchange id, so a retry replaces that exchange on the server.
function toMessages(exchanges: Exchange[]): ChatMessage[] {
  return exchanges.flatMap(({ id, prompt, answer }): ChatMessage[] => [
    { id: `${id}:user`, role: "user", text: prompt },
    { ...answer, id, role: "assistant" },
  ]);
}

export type ChatStoreDeps = {
  streamChat: typeof defaultStreamChat;
  createId: () => string;
  // The rest have defaults. Tests replace them to control keys and time.
  createKey?: () => string;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  random?: () => number;
  // Makes a saved conversation on the first message. Without it, nothing is saved.
  startConversation?: () => Promise<string>;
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

export function createChatStore(
  deps: ChatStoreDeps = { streamChat: defaultStreamChat, createId: () => crypto.randomUUID() },
  saved?: SavedChat,
) {
  let controller: AbortController | null = null;
  // One key per answer. Nothing renders it, so it is not part of the state.
  const keys = new Map<string, string>(saved?.exchanges.map(({ id }) => [id, id]));
  const createKey = deps.createKey ?? (() => crypto.randomUUID());
  const sleep = deps.sleep ?? wait;
  const random = deps.random ?? Math.random;

  return create<ChatState>()((set, get) => {
    function updateAssistant(id: string, change: (message: AssistantMessage) => AssistantMessage) {
      set((state) => ({
        messages: state.messages.map((message) =>
          message.role === "assistant" && message.id === id ? change(message) : message,
        ),
      }));
    }

    function applyToAnswer(id: string, event: AgentEvent) {
      updateAssistant(id, (message) => applyEvent(message, event));
    }

    function markStopped(id: string) {
      updateAssistant(id, stopAnswer);
    }

    // One request. A failure is returned, not applied, so the caller can retry first.
    async function attempt(id: string, prompt: string, signal: AbortSignal) {
      let { conversationId } = get();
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

      if (conversationId === null && deps.startConversation) {
        try {
          conversationId = await deps.startConversation();
        } catch {
          if (signal.aborted) markStopped(id);
          else failure = fail("Could not create the chat.", true);
          return { failure, progressed };
        }
        // Kept even after a Stop, so the next message goes into the same chat.
        set({ conversationId });
        if (signal.aborted) {
          markStopped(id);
          return { failure, progressed };
        }
      }

      try {
        const events = deps.streamChat(prompt, signal, {
          idempotencyKey: keys.get(id),
          ...(conversationId && { conversationId }),
          onRequestId: (requestId) => updateAssistant(id, (message) => ({ ...message, requestId })),
        });
        for await (const event of events) {
          if (isTerminalEvent(event)) finished = true;
          if (event.type === "error") {
            failure = event;
            continue;
          }
          if (event.type !== "start") progressed = true;
          applyToAnswer(id, event);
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
            applyToAnswer(id, failure);
            return;
          }

          // Exponential backoff with full jitter.
          await sleep(random() * BASE_DELAY_MS * 2 ** retries, abort.signal);
          if (abort.signal.aborted) {
            markStopped(id);
            return;
          }
          updateAssistant(id, (message) => ({
            ...message,
            attempts: (message.attempts ?? 1) + 1,
            requestId: undefined,
          }));
        }
      } finally {
        if (controller === abort) controller = null;
      }
    }

    return {
      // Part of the initial state, so the server render shows the history too.
      messages: toMessages(saved?.exchanges ?? []),
      conversationId: saved?.id ?? null,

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
