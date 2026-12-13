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
- **Mock only:** the reviewer and the failure commands.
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
