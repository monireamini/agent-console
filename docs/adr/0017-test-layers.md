# 0017. Test layers: Jest and Playwright

- Status: Accepted
- Date: 2026-12-20

## Context

Jest with jsdom is fast, but it has no layout, no real network and no Server Components. Some bugs
live only where the browser, the server and the stream meet: a stream that stops in the wrong
place, a page rendered on the server and then hydrated, a Stop button that does not reach the
agent. Jest cannot see these.

## Decision

- Three layers:
  1. Pure logic (reducer, parsers, BM25, tool protocol): Jest, `node` environment.
  2. Components and store wiring: Jest and React Testing Library, with fake data.
  3. User flows: Playwright, in a real browser against the real server.
- The rule: if a bug can only appear when the browser, the server and the stream are all real, the
  test belongs in Playwright. Everything else stays in Jest. No Jest test moves.
- Playwright tests live in `e2e/`, named `*.spec.ts`. Jest ignores that folder. `yarn test` runs
  Jest only; `yarn e2e` runs Playwright.
- The server for the tests is the production build (`yarn build && yarn start`) on port 3100 with
  `AGENT_PROVIDER=mock`. Dev mode compiles pages on demand, so it is slow and unpredictable.
- One worker, no retries. The history, idempotency and failure stores live in server memory, so
  tests share one server and use their own prompts. A flaky test is fixed, not retried.
- Chromium only. More browsers add time and little value for this project.
- No fixed sleeps. Tests use Playwright's auto-waiting and `expect(...)`, which retries.
- The Ollama provider is tested end to end against a small fake Ollama HTTP server (a later
  commit). The real model stays a manual check.

## Consequences

- E2E tests are slow (a build and a browser), so we keep them to real user flows, about 15 to 20.
- CI needs a separate job with a browser install (a later commit).
- Tests must not depend on server state from another test.

## Update 2026-12-21

The build now runs in `yarn e2e`, before Playwright, and two servers start from it: the mock agent
on port 3100 and the Ollama provider with a fake Ollama on port 3101. See
[0018](0018-fake-ollama.md). The rest of this decision stands.
