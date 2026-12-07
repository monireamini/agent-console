# 0009. Trace events: steps and tool calls

- Status: Accepted
- Date: 2026-12-07

## Context

Phase 3 shows what the agent does, not only what it says: which step it is in, which tool it calls,
and what the tool returns. The stream of [ADR 0007](0007-streaming-protocol.md) only has `start`,
`token`, `done` and `error`. We need more event types, and old and new code must be able to live
together. This ADR extends ADR 0007. It does not replace it.

## Decision

- Four new events:
  - `step_start { stepId, agent, label }` and `step_end { stepId }`. A step is a span of work done
    by one agent (`"worker"` or `"reviewer"`). Two events let a timeline show "running" and
    "finished".
  - `tool_call { callId, stepId, name, args }`. `args` is a plain object.
  - `tool_result { callId, ok, output }`. `output` is a string, for success and for failure. `ok`
    tells the UI how to show it.
- Ids link the events: `callId` joins a result to its call, `stepId` joins a call to its step. The
  server sends them in order (`step_start`, then calls and results, then `step_end`). The client
  ignores an event with an id it does not know, instead of crashing.
- The terminal rule does not change. Every run ends with exactly one `done` or `error`. The new
  events are not terminal.
- The client checks every event at runtime. Two different problems are treated differently:
  - A `type` the client does not know is skipped. This is forward compatibility: a newer server can
    add events without breaking an older client.
  - A known `type` with a wrong shape is a `StreamProtocolError`. It is a bug, so it must be loud.
- Every `switch` over events ends with `default: assertNever(event)`. When a new event is added,
  TypeScript points to each place that must handle it.
- The list of known types is a `Record<AgentEventType, true>`, so adding a type to the union without
  adding it to the list is a compile error.

## Consequences

- Old clients no longer break on new events. They skip them and lose the trace, nothing more.
- A new terminal event type must not be added by skipping. An old client would skip it and report a
  lost connection. A change like that needs a protocol version.
- The reviewer agent (commit 5) will add an optional `stepId` to `token`, so a token can say which
  step it belongs to. Optional keeps old tokens valid.
- `output` as a string is enough for the mock tools. Phase 4 may add structured errors.
- Unknown ids are ignored, so a bug on the server can hide part of a trace. Tests must cover the
  order the server sends.
