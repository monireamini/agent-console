# Agent Console

[![CI](https://github.com/monireamini/agent-console/actions/workflows/ci.yml/badge.svg)](https://github.com/monireamini/agent-console/actions/workflows/ci.yml)

A small web UI for an LLM agent, built to practice and show the front-end side of AI products:

- token-by-token streaming with real cancellation
- tool calls and a step-by-step trace of what the agent did
- error and retry states
- a small RAG tool that shows its sources

This is a learning and showcase project, not a production system.

## Status

Phase 0 (foundation) is done: project setup, design tokens, linting, tests, CI and four example
pages. The agent itself comes next:

1. Streaming `POST /api/chat` with a mock agent
2. Chat UI, Zustand state and a stop button
3. Tool cards, trace and a reviewer agent
4. Error and retry states, request ids, idempotency keys
5. Chat history with TanStack Query
6. RAG `search_docs` tool with sources
7. A local model with Ollama
8. End-to-end tests with Playwright
9. Docker, Kubernetes (kind) and architecture notes

## Stack

- Next.js (App Router) and React
- Strict TypeScript
- Tailwind CSS v4 with design tokens
- Jest and React Testing Library
- ESLint and Prettier
- GitHub Actions for CI, Dependabot for updates
- Yarn 1 (Classic)

## Getting started

You need Node.js 20.9 or newer.

```bash
yarn install
yarn dev
```

Open http://localhost:3000. Health check: `curl http://localhost:3000/api/health`

## Scripts

```bash
yarn dev            # development server
yarn build          # production build, prints which routes are static or dynamic
yarn start          # serve the production build
yarn typecheck      # TypeScript, no output
yarn lint           # ESLint
yarn format         # Prettier, writes changes
yarn format:check   # Prettier, only checks (used by CI)
yarn test           # Jest and React Testing Library
yarn test:watch     # re-run tests on every change
```

## Pages and rendering modes

Every page shows how it was rendered and when. Compare the time with the mode.

| Route         | Mode                           | What to notice                                   |
| ------------- | ------------------------------ | ------------------------------------------------ |
| `/`           | static + client island         | time is the build time; the composer is hydrated |
| `/about`      | static (SSG)                   | time is the build time                           |
| `/knowledge`  | ISR, `revalidate = 60`         | time changes at most once a minute               |
| `/chats/[id]` | SSR, `force-dynamic`, Suspense | time is "now"; the trace streams in 1.5 s later  |

Use `yarn build && yarn start` to see this. In `yarn dev` every page renders on every request.

## Project layout

```
.github/workflows/ci.yml   CI: format, lint, types, tests, build
.github/dependabot.yml     weekly updates for packages and actions
docs/adr/                  architecture decision records
src/app/                   routes: /, /about, /knowledge, /chats/[id], /api/health
src/app/globals.css        Tailwind import and design tokens
src/components/            render badge, composer (client island), nav links
src/lib/                   render-time helper
eslint.config.mjs          ESLint flat config
.prettierrc.json           Prettier options and the Tailwind plugin
jest.config.mjs            Jest config built on next/jest
jest.setup.ts              loads the jest-dom matchers
```

Tests sit next to the code they cover, as `*.test.ts(x)`.

## Decisions

The reasons behind the main choices are in [docs/adr](docs/adr/README.md).

## Conventions

Commit messages: `[Phase N] type(scope): subject`, for example
`[Phase 0] chore: scaffold Next.js`. Each finished phase gets a git tag, for example
`phase-0-foundation`.

## License

MIT, see [LICENSE](LICENSE).
