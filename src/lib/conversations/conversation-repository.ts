// Saved chat history: in Postgres when DATABASE_URL is set (ADR 0021), or else in the memory of
// one server process (ADR 0012).
import { Pool } from "pg";
import type { Answer } from "@/lib/chat/answer";
import { createPostgresRepository } from "./postgres-repository";
import { NEW_TITLE, TTL_MS, titleFrom } from "./rules";

export { NEW_TITLE, TTL_MS };

export type Exchange = { id: string; prompt: string; answer: Answer };

export type Conversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  exchanges: Exchange[];
};

export type ConversationSummary = Pick<Conversation, "id" | "title" | "updatedAt">;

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

function fromEnvironment(): ConversationRepository {
  const url = process.env.DATABASE_URL;
  if (!url) return createConversationRepository();

  const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
  // Without a listener, an error on an idle connection would stop the server.
  pool.on("error", (error) => console.error("[db]", error.message));
  return createPostgresRepository(pool);
}

// Next.js can load a module more than once (route handlers, pages, hot reload).
// globalThis gives all of them the same repository.
const shared = globalThis as typeof globalThis & { conversations?: ConversationRepository };

export const conversations = (shared.conversations ??= fromEnvironment());
