# API

## Streaming API

`POST /api/chat` takes `{ "prompt": "..." }` and streams one JSON event per line (NDJSON):

```bash
curl -N -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"hello"}'
```

Events: `start`, `token`, `done` and `error`, plus `step_start`, `step_end`, `tool_call` and `tool_result` for the agent trace. Every run ends with exactly one `done` or `error`. A client skips event types it does not know.
Closing the connection stops the agent. Bad requests get a normal `400` JSON response. The
reasons for this design are in [ADR 0007](adr/0007-streaming-protocol.md) and [ADR 0009](adr/0009-trace-events.md).

An `error` event can carry `retryable: true`, which means the same request may be sent again. A
missing value means `false`. The reasons are in [ADR 0011](adr/0011-errors-and-retries.md).

Every response has an `X-Request-Id` header. A client may send an `Idempotency-Key` header to make
retries safe: a finished run is replayed (`Idempotency-Replayed: true`), a running one gets `409`,
and the same key with another prompt gets `422`. The store is in memory, for one server only.

To try the error handling, start a prompt with `/busy-once` (fails before the answer), `/crash-once`
(fails during the answer) or `/fail` (a failure that cannot be retried).

The chat sends one key for each message. If a retryable failure happens before anything is on the
screen, it retries up to two times with backoff and jitter.

`POST /api/chat` also takes an optional `conversationId`. The server then saves the exchange when
the run ends, under the idempotency key, so a retry replaces it and a replay saves nothing. An
unknown id gets `404`.

A `token` with a `stepId` belongs to that step, not to the answer: the reviewer agent sends its
note this way. The reasons are in [ADR 0010](adr/0010-reviewer-agent.md).

The `start` event may carry `provider: { name, model? }`. The route adds it, and the chat shows it
under each finished answer. An old client ignores it. The reasons are in
[ADR 0016](adr/0016-provider-label.md). The Ollama agent adds the error codes
`ollama_unreachable`, `ollama_failed` and `model_bad_output`, which can be retried, and
`model_not_found`, which cannot.

For a prompt without a calculation, the agent searches the documents in `knowledge/` (BM25 keyword
search). The `tool_result` then carries `sources`, and `[1]` in the answer means the first one. The
reasons and limits are in [ADR 0013](adr/0013-retrieval.md).

## Conversations API

| Request                          | Answer                                    |
| -------------------------------- | ----------------------------------------- |
| `GET /api/conversations`         | `200 { conversations }`, newest first     |
| `POST /api/conversations`        | `201 { conversation }`, empty             |
| `GET /api/conversations/[id]`    | `200 { conversation }` with its exchanges |
| `DELETE /api/conversations/[id]` | `204`                                     |

The last two answer `404` with `code: "conversation_not_found"` for an unknown id.

Each browser sees only its own conversations. The first `POST` sets an `HttpOnly` cookie with a
random id, and another browser's conversation also answers `404`. This is not a login.
A conversation is removed 24 hours after its last message.

History is kept
in Postgres when `DATABASE_URL` is set. Otherwise it is in the memory of one server process, and a
restart empties it. The reasons, and how the browser
keeps this server data apart from the chat store, are in
[ADR 0012](adr/0012-conversation-history.md).

```bash
curl -s -c /tmp/cookies.txt -X POST http://localhost:3000/api/conversations
curl -s -b /tmp/cookies.txt http://localhost:3000/api/conversations
```
