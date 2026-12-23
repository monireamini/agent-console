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
// A conversation is removed this long after its last change.
export const TTL_MS = 24 * 60 * 60 * 1000;

type Deps = { now?: () => number; createId?: () => string };

// Async, because a database answers later. The memory version below follows the same contract.
export type ConversationRepository = {
  list(owner: string): Promise<ConversationSummary[]>;
  get(owner: string, id: string): Promise<Conversation | undefined>;
  create(owner: string): Promise<Conversation>;
  // Replaces the exchange with the same id, or adds it. False if the conversation is gone.
  saveExchange(owner: string, conversationId: string, exchange: Exchange): Promise<boolean>;
  delete(owner: string, id: string): Promise<boolean>;
};

function titleFrom(prompt: string): string {
  return prompt.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE) || NEW_TITLE;
}

export function createConversationRepository({
  now = Date.now,
  createId = () => crypto.randomUUID(),
}: Deps = {}): ConversationRepository {
  const items = new Map<string, { owner: string; conversation: Conversation }>();

  // No timer: expired conversations are removed when the repository is next used.
  function removeExpired() {
    const oldest = now() - TTL_MS;
    for (const [id, { conversation }] of items) {
      if (conversation.updatedAt <= oldest) items.delete(id);
    }
  }

  // Another owner's conversation looks the same as a missing one.
  function find(owner: string, id: string): Conversation | undefined {
    removeExpired();
    const item = items.get(id);
    return item?.owner === owner ? item.conversation : undefined;
  }

  // Everything going in or out is copied, so callers cannot change stored data by accident.
  return {
    async list(owner) {
      removeExpired();
      return [...items.values()]
        .filter((item) => item.owner === owner)
        .map((item) => item.conversation)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
    },

    async get(owner, id) {
      return structuredClone(find(owner, id));
    },

    async create(owner) {
      removeExpired();
      const time = now();
      const conversation: Conversation = {
        id: createId(),
        title: NEW_TITLE,
        createdAt: time,
        updatedAt: time,
        exchanges: [],
      };
      items.set(conversation.id, { owner, conversation });
      return structuredClone(conversation);
    },

    async saveExchange(owner, conversationId, exchange) {
      const conversation = find(owner, conversationId);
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

    async delete(owner, id) {
      return find(owner, id) !== undefined && items.delete(id);
    },
  };
}

// Next.js can load a module more than once (route handlers, pages, hot reload).
// globalThis gives all of them the same repository.
const shared = globalThis as typeof globalThis & { conversations?: ConversationRepository };

export const conversations = (shared.conversations ??= createConversationRepository());
