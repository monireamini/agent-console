# 0019 Container image

## Status

Accepted (2026-12-22)

## Context

The app has to run the same way on any machine and later in Kubernetes. The image should be small,
hold no secrets or development tools, and not run as root.

## Decision

- A multi-stage Dockerfile: dependencies, build, run.
- `node:22-alpine`, the same major Node version as CI.
- Next.js standalone output: `node server.js` with only the traced files.
- Standalone is switched on by `NEXT_OUTPUT=standalone`, which only the Docker build sets, so
  `yarn start` and the Playwright tests do not change.
- `knowledge/` comes through `outputFileTracingIncludes`, so the list of files lives in one place.
- The server runs as user 1000.
- A `HEALTHCHECK` calls `/api/health`, which does not depend on Ollama.
- Ollama and its model stay outside the image. The app reaches them by `OLLAMA_URL`.

## Consequences

- CI and the image build the app in two different output modes.
- A new folder that the server reads at run time (or a `public/` folder) must be added to the
  tracing list or the Dockerfile.
- The server can write to `.next`, which the `/knowledge` page needs to revalidate.
- The base image tag moves with Node 22 patches, so two builds can differ. Pinning a digest would
  fix that and would need regular updates.
- Alpine uses musl, not glibc. A future native dependency must support it.
