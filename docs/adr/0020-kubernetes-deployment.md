# 0020 Kubernetes deployment

## Status

Accepted (2026-12-23)

## Context

The app has to run in Kubernetes, and we want to practise deploying and debugging it locally. The
conversation history, the idempotency keys and the search index live in the memory of one process.

## Decision

- A local cluster with kind. Plain YAML in `k8s/app/`, with no Helm or Kustomize.
- One replica with the `Recreate` strategy, so two pods with separate memory never serve together.
- Settings come from a ConfigMap. There are no secrets yet.
- Readiness and liveness probes call `/api/health`, which does not depend on Ollama.
- The namespace enforces the `restricted` pod security rules.
- The image is loaded into the cluster with `kind load`, so no registry is needed.

## Consequences

- Every update has a short downtime, and a restart loses the history.
- A changed ConfigMap needs a rollout restart before the app sees it.
- A pod that uses more than 512 MiB is killed. A pod that needs more than half a CPU is slowed.
- The root filesystem stays writable, because the `/knowledge` page writes to `.next` when it
  revalidates.
- There is no Ingress: the app is reached with `kubectl port-forward`.

## Update (2026-12-23)

An unknown `AGENT_PROVIDER` used to fail only on the first chat request, in a pod that looked
healthy. `src/instrumentation.ts` now checks it at startup and exits. With `Recreate`, a bad value
takes the app down at once: visible, but with no old pod to fall back to.
