# 0014 Agent providers and a prompt-based tool protocol

## Status

Accepted

## Context

The mock agent is deterministic, but it is not a model. We also want a real local model
(`gemma3:4b` in Ollama). Tests and CI must still run without one. Ollama does not list the
`tools` capability for `gemma3:4b`, so its native tool calling is not available.

## Decision

- **Provider:** an `AgentProvider` has one method, `run`, which yields `AgentEvent`s. The events
  do not change, so the UI, history and idempotency do not depend on the provider.
- **Selection:** `AGENT_PROVIDER` is `mock` (default) or, once added, `ollama`. Another value
  is an error.
- **Mock only:** the failure commands. The reviewer is also optional for Ollama, see below.
- **Tool protocol:** the model replies with an answer, or with one line:
  `TOOL: {"name":"calculator","args":{"expression":"12*7"}}`. Only the start of the reply is held
  back, so an answer still streams.
- **Malformed calls:** remove harmless noise (code fences), then ask the model to repair it once,
  shown as a trace step. If it fails again, send a retryable `model_bad_output` error.

## Consequences

- A tool line after normal text is shown as text, not run.
- The model sees only the current prompt, not the earlier messages.
- The first request is slow while Ollama loads the model.
- A repair costs one more model call. Its trace step also stops the automatic retry.
- At most 3 tool calls per answer. After the third, the model is told to answer in plain text, and
  one more tool line is a `model_bad_output` error.
- The UI numbers all sources of an answer in one list, so the numbers shown to the model continue
  across searches: the second search starts after the last source of the first.
- The model reads the whole passage of each source (cut at 1000 characters). The user sees the
  snippet of 160 characters.
- Every request uses temperature 0: a tool line should not change from run to run.
- The calculator does one operation, like `12*7`. A longer expression is refused, so the model has
  to calculate in steps. Otherwise `(1+2)*3` would silently give 3.
- The prompt has firm rules and three worked examples, shown as earlier turns of the chat. A small
  model follows examples better than rules.
- A reply that starts with a tool name, such as `SEARCH_DOCS:`, counts as a broken tool call and
  goes to the repair. Small models imitate a tool and invent its result, and that must not reach
  the user as an answer.
- With `OLLAMA_REVIEWER=1`, a second model call checks the finished answer against what the tools
  returned, and shows as a reviewer step in the trace. It is off by default: it doubles the wait
  on a small model. A failed review does not fail the answer.
- The calculator result shown to the model and to the reviewer includes the expression
  (`12*7 = 84`). Without it, the reviewer cannot see that the answer "12*7 is 84" repeats the
  evidence, and it raised a false alarm.
