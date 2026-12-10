// Saved chat history, in the memory of one server process (ADR 0012).
import type { Answer } from "@/lib/chat/answer";

export type Exchange = { id: string; prompt: string; answer: Answer };

export type Conversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  exchanges: Exchange[];
};

export type ConversationSummary = Pick<Conversation, "id" | "title" | "updatedAt">;

export const NEW_TITLE = "New chat";
const MAX_TITLE = 60;

type Deps = { now?: () => number; createId?: () => string };

function titleFrom(prompt: string): string {
  return prompt.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE) || NEW_TITLE;
}

export function createConversationRepository({
  now = Date.now,
  createId = () => crypto.randomUUID(),
}: Deps = {}) {
  const items = new Map<string, Conversation>();

  // Everything going in or out is copied, so callers cannot change stored data by accident.
  return {
    list(): ConversationSummary[] {
      return [...items.values()]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
    },

    get(id: string): Conversation | undefined {
      return structuredClone(items.get(id));
    },

    create(): Conversation {
      const time = now();
      const conversation: Conversation = {
        id: createId(),
        title: NEW_TITLE,
        createdAt: time,
        updatedAt: time,
        exchanges: [],
      };
      items.set(conversation.id, conversation);
      return structuredClone(conversation);
    },

    // Replaces the exchange with the same id, or adds it. False if the conversation is gone.
    saveExchange(conversationId: string, exchange: Exchange): boolean {
      const conversation = items.get(conversationId);
      if (!conversation) return false;

      const copy = structuredClone(exchange);
      const index = conversation.exchanges.findIndex((item) => item.id === copy.id);
      if (index === -1) conversation.exchanges.push(copy);
      else conversation.exchanges[index] = copy;

      const first = conversation.exchanges[0];
      if (first) conversation.title = titleFrom(first.prompt);
      conversation.updatedAt = now();
      return true;
    },

    delete(id: string): boolean {
      return items.delete(id);
    },
  };
}

export type ConversationRepository = ReturnType<typeof createConversationRepository>;

// Next.js can load a module more than once (route handlers, pages, hot reload).
// globalThis gives all of them the same repository.
const shared = globalThis as typeof globalThis & { conversations?: ConversationRepository };

export const conversations = (shared.conversations ??= createConversationRepository());
