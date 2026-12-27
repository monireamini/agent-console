# 0012. Conversation history and server state

- Status: Accepted. Storage and privacy changed later, see the Updates at the end
- Date: 2026-12-11

## Context

A chat disappears on reload. We want a list of conversations that can be opened and deleted. The app
now has two kinds of state: what the server has saved, and the answer that is streaming right now.

## Decision

Ownership:

- TanStack Query owns server state: the conversation list and a saved conversation.
- Zustand owns the live chat: the messages on screen, streaming, stop and retry
  ([ADR 0008](0008-state-management.md)).
- Opening a conversation copies the saved data into the store once. The server prefetches it, so
  each opened conversation gets its own store, behind a provider. The page `/` keeps the shared
  store: it is a scratch chat that is not saved.
- Query keys are `["conversations"]` and `["conversations", id]`. `staleTime` is 30 seconds. Both
  are invalidated when an answer ends. Delete is optimistic and rolls back on failure.
- New chat waits for the server, because the server makes the id, then opens the conversation.
- Deleting something that is already gone (`404`) counts as done. Deleting the open conversation
  leads back to `/`.

Data:

- A conversation holds exchanges: one prompt and its answer.
- The history lives in a repository in server memory, kept on `globalThis` so that route handlers
  and pages share one instance.

API:

- `GET /api/conversations`: `200 { conversations }`, newest first, without exchanges.
- `POST /api/conversations`: `201 { conversation }`, empty.
- `GET /api/conversations/[id]`: `200 { conversation }` or `404`.
- `DELETE /api/conversations/[id]`: `204` or `404`.
- `404` bodies are `{ error, code: "conversation_not_found" }`.

Saving:

- `POST /api/chat` gets an optional `conversationId`. The server saves the exchange when the run
  ends. Without the field, nothing is saved.
- The exchange id is the idempotency key (or the request id if there is no key). Saving the same id
  again replaces the exchange, so a retry never adds a duplicate.
- An unknown `conversationId` gets `404`. The same key in another conversation gets `422`.
- A replay saves nothing. A run without a final event is saved as stopped, also when the agent code
  throws.

## Consequences

As first decided. The first two points no longer hold, see the Updates.

- A restart loses the history, and several replicas would each have their own. A database is the
  fix for both.
- There are no users: everyone who can reach the server sees every conversation.
- Nothing limits how much memory the history can use.
- In development, a change to the repository code needs a server restart.

## Update 2026-12-13

- `/` is no longer a scratch chat. The first message creates a conversation, and the URL changes
  to `/chats/[id]` with `window.history.replaceState`, so the page stays mounted and the answer
  keeps streaming. Each new chat has its own store.
- New chat only opens `/`, so no empty conversations pile up.
- Creating a conversation is not idempotent: if its response is lost, a retry can leave an empty
  one behind.

## Update 2026-12-23

The app will have a public demo, so visitors must not see each other's chats.

- The first `POST /api/conversations` sets a random id in a cookie: `HttpOnly`, `SameSite=Lax`,
  and `Secure` behind HTTPS.
- Every read and write of the repository takes this id. Another browser's conversation answers
  `404`, the same as a missing one, so an id does not reveal that it exists.
- This is privacy between visitors, not authentication. Whoever has the cookie sees the chats, and
  clearing cookies loses them.
- A conversation is removed 24 hours after its last change, so a public demo does not keep growing.
  There is no timer: the repository removes expired ones when it is next used. The number of
  conversations within one day is still not limited.

## Update 2026-12-24

With `DATABASE_URL` set, the history is kept in Postgres and survives restarts
([0021](0021-postgres-history.md)). Without it, it is still in memory.
