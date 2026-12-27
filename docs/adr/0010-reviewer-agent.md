# 0010. Reviewer agent: tokens belong to a step

- Status: Accepted
- Date: 2026-12-08

## Context

Phase 3 adds a second agent, the reviewer. It checks the answer of the first agent (the worker) and
writes a short note. That note is text too, but it is not the answer. The stream of
[ADR 0009](0009-trace-events.md) has one kind of text event, `token`, and the client appends every
token to the answer. We need a way to tell whose text a token is.

## Decision

- The reviewer is a step with `agent: "reviewer"`. It runs after the worker has finished its answer,
  so the user reads the answer first and the review comes after.
- `token` gets an optional `stepId`:
  - no `stepId`: the token is part of the answer, exactly as before;
  - with a `stepId`: the token is text written by that step. The store appends it to the `text` of
    that step, and the trace shows it. It never reaches the answer.
- A token with an unknown `stepId` is ignored, the same rule as for the other ids in ADR 0009.
- The mock agent runs the reviewer only when the route asks for it (`reviewer: true`) and only when
  the worker used a tool, because that is when there is something to check.
- If the run is aborted during the review, the agent closes the step with `step_end` and then sends
  `done` with `reason: "aborted"`. The terminal rule does not change.
- The reviewer does not change the answer. A reviewer that corrects the answer would need its own
  event, and that is left for later.

## Consequences

- The rule "skip unknown event types" does not cover a new field on a known type. A client built
  before this ADR keeps only `type` and `text` of a token, so it would show the review note inside
  the answer. Client and server are one app and ship together, so this is fine for now. If they
  ever ship separately, we need a protocol version.
- The trace is now the place for the own output of each agent. On screens below the `lg`
  breakpoint the trace column is hidden. ~~So the review is not visible there yet.~~ Each answer
  now has a "View trace" button that opens the trace as a sheet.
- Any future agent can write text the same way, with no new event type.
