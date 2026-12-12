# Agent Console

[![CI](https://github.com/monireamini/agent-console/actions/workflows/ci.yml/badge.svg)](https://github.com/monireamini/agent-console/actions/workflows/ci.yml)

A small web UI for an LLM agent, built to practice and show the front-end side of AI products:

- token-by-token streaming with real cancellation
- tool calls and a step-by-step trace of what the agent did
- error and retry states
- a small RAG tool that shows its sources

This is a learning and showcase project, not a production system.

## Status

Phases 0 (foundation), 1 (streaming), 2 (chat UI), 3 (tools and trace), 4 (errors and retries), 5 (conversation history) and 6 (RAG with sources) are done. The server streams the answer of a mock agent as
NDJSON, and the home page is a chat screen with a Zustand store, a Stop button and auto-scroll.
The agent can use a calculator tool, and a reviewer agent checks the answer. Tool calls appear as
cards in the answer, and the trace column shows the steps. A failed answer shows its request id, and
a retryable failure is retried or gets a Retry button. Conversations are saved on the server and
listed in a sidebar, where they can be opened, created and deleted. The home page is a scratch chat
that is not saved. The agent searches a few local documents and cites what it used. The next phase
adds a local model with Ollama.

1. Streaming `POST /api/chat` with a mock agent (done)
2. Chat UI, Zustand state and a stop button (done)
3. Tool cards, trace and a reviewer agent (done)
4. Error and retry states, request ids, idempotency keys (done)
5. Chat history with TanStack Query (done)
6. RAG `search_docs` tool with sources (done)
7. A local model with Ollama
8. End-to-end tests with Playwright
9. Docker, Kubernetes (kind) and architecture notes

## Stack

- Next.js (App Router) and React
- Strict TypeScript
- Tailwind CSS v4 with design tokens
- Zustand for client state
- TanStack Query for server state (the conversation list and history)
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

## Debugging

`yarn dev --inspect` opens the Node inspector. In VS Code, the launch configs in `.vscode` attach to
the server ("Attach to Next.js server") or debug the page in Chrome ("Debug Next.js in Chrome").

## Streaming API

`POST /api/chat` takes `{ "prompt": "..." }` and streams one JSON event per line (NDJSON):

```bash
curl -N -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"hello"}'
```

Events: `start`, `token`, `done` and `error`, plus `step_start`, `step_end`, `tool_call` and `tool_result` for the agent trace. Every run ends with exactly one `done` or `error`. A client skips event types it does not know.
Closing the connection stops the agent. Bad requests get a normal `400` JSON response. The
reasons for this design are in [ADR 0007](docs/adr/0007-streaming-protocol.md) and [ADR 0009](docs/adr/0009-trace-events.md).

An `error` event can carry `retryable: true`, which means the same request may be sent again. A
missing value means `false`. The reasons are in [ADR 0011](docs/adr/0011-errors-and-retries.md).

Every response has an `X-Request-Id` header. A client may send an `Idempotency-Key` header to make
retries safe: a finished run is replayed (`Idempotency-Replayed: true`), a running one gets `409`,
and the same key with another prompt gets `422`. The store is in memory, for one server only.

To try the error handling, start a prompt with `/busy-once` (fails before the answer), `/crash-once`
(fails during the answer) or `/fail` (a failure that cannot be retried).

The chat sends one key for each message. If a retryable failure happens before anything is on the
screen, it retries up to two times with backoff and jitter.

`POST /api/chat` also takes an optional `conversationId`. The server then saves the exchange when
the run ends, under the idempotency key, so a retry replaces it and a replay saves nothing. An
unknown id gets `404`.

A `token` with a `stepId` belongs to that step, not to the answer: the reviewer agent sends its
note this way. The reasons are in [ADR 0010](docs/adr/0010-reviewer-agent.md).

For a prompt without a calculation, the agent searches the documents in `knowledge/` (BM25 keyword
search). The `tool_result` then carries `sources`, and `[1]` in the answer means the first one. The
reasons and limits are in [ADR 0013](docs/adr/0013-retrieval.md).

## Conversations API

| Request                          | Answer                                    |
| -------------------------------- | ----------------------------------------- |
| `GET /api/conversations`         | `200 { conversations }`, newest first     |
| `POST /api/conversations`        | `201 { conversation }`, empty             |
| `GET /api/conversations/[id]`    | `200 { conversation }` with its exchanges |
| `DELETE /api/conversations/[id]` | `204`                                     |

The last two answer `404` with `code: "conversation_not_found"` for an unknown id. History is kept
in the memory of one server process, so a restart empties it. The reasons, and how the browser
keeps this server data apart from the chat store, are in
[ADR 0012](docs/adr/0012-conversation-history.md).

```bash
curl -s -X POST http://localhost:3000/api/conversations
curl -s http://localhost:3000/api/conversations
```

## Pages and rendering modes

Every page shows how it was rendered and when. Compare the time with the mode.

| Route         | Mode                           | What to notice                                            |
| ------------- | ------------------------------ | --------------------------------------------------------- |
| `/`           | static + client island         | time is the build time; the chat screen is hydrated       |
| `/about`      | static (SSG)                   | time is the build time                                    |
| `/knowledge`  | ISR, `revalidate = 60`         | lists the documents; time changes at most once a minute   |
| `/chats/[id]` | SSR, `force-dynamic`, hydrated | time is "now"; the saved messages are already in the HTML |

Use `yarn build && yarn start` to see this. In `yarn dev` every page renders on every request.

## Project layout

```
.github/workflows/ci.yml   CI: format, lint, types, tests, build
.github/dependabot.yml     weekly updates for packages and actions
docs/adr/                  architecture decision records
knowledge/                 markdown documents the agent can search
src/app/                   routes: /, /about, /knowledge, /chats/[id]
src/app/api/               route handlers: /api/health, /api/chat (streaming), /api/conversations
src/app/globals.css        Tailwind import and design tokens
src/components/            render badge, composer, sidebar, nav links, conversation list and chat,
                           chat screen, message list and item, cited answer, tool-call card,
                           trace panel and timeline, document list
src/lib/                   shared helpers (render time, assertNever)
src/lib/agent/             events, mock agent with a calculator tool, NDJSON writer and reader,
                           chat client
src/lib/chat/              Zustand chat store, answer reducer, trace (steps and tool calls)
src/lib/conversations/     conversation repository (in memory), API client, query keys
src/lib/rag/               chunker, BM25 retriever and document list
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
`phase-0-foundation`, `phase-1-streaming`, `phase-2-chat-ui`, `phase-3-trace-and-tools`,
`phase-4-error-retry`, `phase-5-history` and `phase-6-rag`.

## License

MIT, see [LICENSE](LICENSE).
