# 0011. Errors, request ids and safe retries

- Status: Accepted
- Date: 2026-12-10

## Context

A run can fail: the agent breaks, the network drops, or the server answers with an HTTP error. The
user wants to try again. A retry must be safe: it must not run the same work twice at the same
time, or run again work that already finished. We also need a way to find one request in the server
logs.

## Decision

Errors:

- The `error` event gets an optional `retryable` boolean. A missing value means `false`. The server
  decides, because it knows why the run failed.
- A JSON error response keeps `error` (the message) and can add `code` and `retryable`.
- Codes in the stream: `agent_busy`, `agent_crashed`, `internal` (retryable) and `agent_refused`
  (not). Codes in a JSON response: `request_in_progress` (retryable), `idempotency_key_reused` and
  `invalid_idempotency_key` (not).
- When there is no answer from the server about it (network failure, lost connection, `5xx`), the
  client treats the failure as retryable. A `4xx` is not retryable, except `409`.

Ids:

- Every response of `/api/chat` has an `X-Request-Id` header. The server makes a new one for every
  HTTP request.
- The client sends an `Idempotency-Key` header: one UUID for each user message, the same for all
  retries of it. The header is optional. A key is 1 to 128 letters, digits, `-` or `_`; anything
  else gets `400`.

The rule for a key is: remember final results, forget temporary ones.

- New key, or no key: run the agent.
- The first run is still going: `409` `request_in_progress`, retryable.
- The run ended with `done: complete` or a non-retryable error: replay the stored events, with the
  header `Idempotency-Replayed: true`.
- The run ended with a retryable error or an abort: forget the key, so the next request runs again.
- The same key with a different prompt: `422` `idempotency_key_reused`, not retryable.
- A stored result expires after 10 minutes.

Retries:

- Manual: a Retry button, only for a retryable error on the last message. It replaces the failed
  answer.
- Automatic: at most 2 retries with exponential backoff and jitter, and only if no event other than
  `start` has arrived. Text on the screen never disappears by itself.

## Consequences

- An old client drops `retryable` without a warning, the same caveat as in
  [ADR 0010](0010-reviewer-agent.md). Client and server ship together, so this is fine for now.
- The idempotency store lives in the memory of one server process. A restart empties it, and with
  several replicas in Kubernetes it would need a shared store.
- A retry can arrive before the server has noticed that the first connection is gone. It then gets
  `409` and has to wait and try again.
- A replay needs the server to keep all events of a run in memory until they expire.
