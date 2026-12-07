import { create } from "zustand";
import { streamChat as defaultStreamChat } from "@/lib/agent/chat-client";
import { isTerminalEvent, type AgentEvent } from "@/lib/agent/events";
import { assertNever } from "@/lib/assert-never";

export type AssistantStatus = "streaming" | "done" | "stopped" | "error";

export type UserMessage = { id: string; role: "user"; text: string };

export type AssistantMessage = {
  id: string;
  role: "assistant";
  text: string;
  status: AssistantStatus;
  errorMessage?: string;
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
        case "step_start":
        case "step_end":
        case "tool_call":
        case "tool_result":
          break;
        case "token":
          patchAssistant(id, (message) => ({ text: message.text + event.text }));
          break;
        case "done":
          patchAssistant(id, () => ({ status: event.reason === "aborted" ? "stopped" : "done" }));
          break;
        case "error":
          patchAssistant(id, () => ({ status: "error", errorMessage: event.message }));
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
            patchAssistant(assistantId, () => ({
              status: "error",
              errorMessage: "The connection closed before the answer was finished.",
            }));
          }
        } catch (caught) {
          patchAssistant(assistantId, () =>
            abort.signal.aborted
              ? { status: "stopped" }
              : {
                  status: "error",
                  errorMessage: caught instanceof Error ? caught.message : "Something went wrong.",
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
