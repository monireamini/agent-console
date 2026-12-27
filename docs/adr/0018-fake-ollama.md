# 0018. Testing the Ollama provider with a fake Ollama

- Status: Accepted
- Date: 2026-12-21

## Context

The Ollama provider has many paths: the tool loop, the repair of a broken tool line, the reviewer,
errors and Stop. Unit tests cover them with a scripted `fetch` (ADR 0014). They do not show that the
real route, the stream and the browser work together with this provider. A real model cannot do
that in a test: it is slow, its replies change, and it does not run in CI.

## Decision

- A small fake of Ollama's `/api/chat` (`e2e/fake-ollama.ts`, plain `node:http`) runs in the test
  process. Each test scripts the replies of the model, and the fake records every request.
- The provider is chosen when the server starts, so a second app server starts from the same
  build: port 3101, `AGENT_PROVIDER=ollama`, `OLLAMA_URL` pointing to the fake (port 3200),
  `OLLAMA_MODEL=fake-model` and `OLLAMA_REVIEWER=1`. The mock server stays on port 3100.
- A second Playwright project runs only `ollama.spec.ts` against port 3101. The first project
  skips that file.
- The build runs once, in the `e2e` script (`yarn build && playwright test`). Two servers must not
  build into the same `.next` folder at the same time.
- Every test checks that the app made exactly the scripted calls: none unscripted, none left.
- The reply formats of the fake follow Ollama: one JSON object per line, an `error` line in the
  middle of a stream, a 404 for a missing model.
- The real model stays a manual check, with screenshots (ADR 0014).

## Consequences

- The Ollama provider is tested end to end in CI, without a model.
- The tests do not prove that a real small model follows the tool protocol. They prove that the app
  does the right thing for each reply the model can give.
- If Ollama changes its stream format, the fake and the client must change together.
- Two app servers use more memory, and `yarn playwright test` alone needs an earlier build.

## Update

The fake also answers `/api/embed` with word-count vectors, so the e2e search uses embeddings
(ADR 0022). It tests the wiring, not the quality of the search.
