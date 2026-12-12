# Agent trace

The trace shows what the agent did, not only what it answered.

## Steps and tool calls

A step has a start and an end. A tool call belongs to a step, and its result is matched by the
call id. The answer shows tool-call cards and the trace column shows the timeline.

## Reviewer agent

After a calculation, a second agent checks the answer. Its tokens carry a step id, so they appear
in its step and not in the answer text.
