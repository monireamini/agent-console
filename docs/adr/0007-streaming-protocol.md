# 0007. Streaming protocol: NDJSON over fetch

- Status: Accepted
- Date: 2026-12-07

## Context

The agent answers token by token, and the user must be able to stop it. The browser needs a way to
receive many small messages from one request. The options were Server-Sent Events (SSE), WebSocket
and newline-delimited JSON (NDJSON) over a normal `fetch` response.

## Decision

- `POST /api/chat` returns a stream. Each line is one JSON event (NDJSON), with the content type
  `application/x-ndjson`.
- Events are a discriminated union: `start`, `token`, `done` and `error`. Every run ends with exactly
  one terminal event (`done` or `error`). A stream that ends without one means the connection was
  lost.
- Input is validated before streaming starts, so bad requests get a normal `400` JSON response.
  A failure after streaming has started is sent as an `error` event, because the status code has
  already been sent.
- Cancel is cooperative. The browser calls `AbortController.abort()`, the server sees
  `request.signal`, and the agent stops. The stream's `cancel()` also closes the agent.
- The server stream is pull-based (`ReadableStream` with `pull`), so a slow reader slows the agent.
- Responses use `Cache-Control: no-store, no-transform` and `X-Accel-Buffering: no`, so caches,
  compression and nginx do not hold the stream back.
- The browser reads with `fetch`, a `ReadableStream` reader, `TextDecoder` and a line buffer, and
  checks every event at runtime.

## Why not the others

- SSE: the browser `EventSource` can only send `GET`, without a body or custom headers. REST with
  SSE would work in two requests (a `POST` that starts a run, then a `GET` that streams it), and
  `EventSource` would reconnect by itself. But the server would have to keep every run and number
  its events, so it can resume. With one `POST` there is nothing to keep between requests. (SSE
  framing over `fetch` would also work, but adds nothing over NDJSON.)
- WebSocket: we only need one direction after the request. WebSocket is harder to run behind
  proxies and serverless platforms, loses normal HTTP status codes and caching rules, and needs
  connection state on both sides.

## Consequences

Good:

- One request per answer, and no run state on the server for reconnecting.
- Easy to debug: `curl -N` shows the events as readable lines.

Costs:

- No automatic reconnect or resume, and no event ids. Phase 4 adds retry with request ids and
  idempotency keys.
- Some proxies can still buffer a response in spite of the headers. This needs checking again in
  Phase 9, behind a real ingress. (Checked with nginx later, see the Updates below.)
- The event format is a contract between server and client. Changing it needs a new event type or a
  protocol version.

## Update 2026-12-27

The Kubernetes setup has no Ingress ([0020](0020-kubernetes-deployment.md)), so buffering behind
one was never checked. [0009](0009-trace-events.md) added more event types.

## Update 2026-12-30

Checked by timestamping each event of a 100-word answer with `curl`:

- On the live demo, behind Reverhost's proxy, the tokens arrived progressively.
- Behind nginx in Docker (default buffering, HTTP/1.1 to the app) they arrived about every 40 ms.
- The same happened with `proxy_ignore_headers X-Accel-Buffering`. So in this setup we could not
  show that the header makes a difference. We keep it as a precaution.

Not tested behind a Kubernetes Ingress or a CDN.
