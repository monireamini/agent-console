# 0016 Which provider answered

## Status

Accepted

## Context

With a mock agent and a real model behind one route, you need to see who made an answer. A global
"current provider" would be wrong for a saved chat that was answered by another provider.

## Decision

- **A new optional field:** the `start` event may carry `provider: { name, model? }`.
- **The route adds it,** with `withProviderInfo`, from `provider.info`. The providers do not know
  about the label.
- **The client validates it** like every other field: a malformed `provider` rejects the event.
- **It is saved with the answer,** so a reloaded chat shows the same label.
- **The label says "reviewed"** only if the answer has a reviewer step.

## Consequences

- An old client drops the field and shows no label.
- A replay (same Idempotency-Key) keeps the provider of the first run.
- An answer saved before this change has no label.
- The model name is the one that was configured, not a promise of what the server runs.
