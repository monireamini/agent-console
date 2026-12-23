// Saved chat history in Postgres (ADR 0021). Used when DATABASE_URL is set.
import type { Pool } from "pg";
import type { Conversation, ConversationRepository, Exchange } from "./conversation-repository";
import { NEW_TITLE, TTL_MS, titleFrom } from "./rules";

type Deps = { now?: () => number; createId?: () => string };

// pg returns bigint columns as strings.
type Row = { id: string; title: string; created_at: string; updated_at: string };

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS conversations (
    id text PRIMARY KEY,
    owner text NOT NULL,
    title text NOT NULL,
    created_at bigint NOT NULL,
    updated_at bigint NOT NULL
  );
  CREATE INDEX IF NOT EXISTS conversations_owner ON conversations (owner, updated_at);
  CREATE TABLE IF NOT EXISTS exchanges (
    conversation_id text NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    id text NOT NULL,
    position bigserial,
    prompt text NOT NULL,
    answer jsonb NOT NULL,
    PRIMARY KEY (conversation_id, id)
  );
`;

export function createPostgresRepository(
  db: Pick<Pool, "query">,
  { now = Date.now, createId = () => crypto.randomUUID() }: Deps = {},
): ConversationRepository {
  let schema: Promise<unknown> | undefined;

  // Creates the tables once, on first use. A failure is forgotten, so the next request tries again.
  function ready() {
    schema ??= db.query(SCHEMA).catch((error: unknown) => {
      schema = undefined;
      throw error;
    });
    return schema;
  }

  const oldest = () => now() - TTL_MS;

  return {
    async list(owner) {
      await ready();
      const { rows } = await db.query<Row>(
        `SELECT id, title, updated_at FROM conversations
         WHERE owner = $1 AND updated_at > $2 ORDER BY updated_at DESC`,
        [owner, oldest()],
      );
      return rows.map((row) => ({
        id: row.id,
        title: row.title,
        updatedAt: Number(row.updated_at),
      }));
    },

    async get(owner, id) {
      await ready();
      const found = await db.query<Row>(
        `SELECT id, title, created_at, updated_at FROM conversations
         WHERE id = $1 AND owner = $2 AND updated_at > $3`,
        [id, owner, oldest()],
      );
      const row = found.rows[0];
      if (!row) return undefined;

      const { rows } = await db.query<Exchange>(
        "SELECT id, prompt, answer FROM exchanges WHERE conversation_id = $1 ORDER BY position",
        [id],
      );
      return {
        id: row.id,
        title: row.title,
        createdAt: Number(row.created_at),
        updatedAt: Number(row.updated_at),
        exchanges: rows,
      };
    },

    async create(owner) {
      await ready();
      // Expired conversations are removed here. Their exchanges go with them (CASCADE).
      await db.query("DELETE FROM conversations WHERE updated_at <= $1", [oldest()]);

      const time = now();
      const conversation: Conversation = {
        id: createId(),
        title: NEW_TITLE,
        createdAt: time,
        updatedAt: time,
        exchanges: [],
      };
      await db.query(
        `INSERT INTO conversations (id, owner, title, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $4)`,
        [conversation.id, owner, conversation.title, time],
      );
      return conversation;
    },

    // One statement, so it is atomic: the conversation row is locked while the exchange is saved.
    async saveExchange(owner, conversationId, exchange) {
      await ready();
      const { rowCount } = await db.query(
        `WITH target AS (
           UPDATE conversations
           SET updated_at = $4, title = CASE WHEN title = $5 THEN $6 ELSE title END
           WHERE id = $1 AND owner = $2 AND updated_at > $3
           RETURNING id
         )
         INSERT INTO exchanges (conversation_id, id, prompt, answer)
         SELECT id, $7::text, $8::text, $9::jsonb FROM target
         ON CONFLICT (conversation_id, id)
         DO UPDATE SET prompt = EXCLUDED.prompt, answer = EXCLUDED.answer`,
        [
          conversationId,
          owner,
          oldest(),
          now(),
          NEW_TITLE,
          titleFrom(exchange.prompt),
          exchange.id,
          exchange.prompt,
          JSON.stringify(exchange.answer),
        ],
      );
      return rowCount === 1;
    },

    async delete(owner, id) {
      await ready();
      const { rowCount } = await db.query(
        "DELETE FROM conversations WHERE id = $1 AND owner = $2 AND updated_at > $3",
        [id, owner, oldest()],
      );
      return rowCount === 1;
    },
  };
}
