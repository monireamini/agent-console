# Agent Console

[![CI](https://github.com/monireamini/agent-console/actions/workflows/ci.yml/badge.svg)](https://github.com/monireamini/agent-console/actions/workflows/ci.yml)

A small web UI for an LLM agent, built to practice and show the front-end side of AI products:

- token-by-token streaming with real cancellation
- tool calls and a step-by-step trace of what the agent did
- error and retry states
- a small RAG tool that shows its sources

This is a learning and showcase project, not a production system.

## Status

Phases 0 (foundation), 1 (streaming), 2 (chat UI), 3 (tools and trace), 4 (errors and retries), 5 (conversation history), 6 (RAG with sources), 7 (a local model with Ollama), 8 (tests with Playwright) and 9 (Docker and Kubernetes) are done. The server
streams the answer of an agent as NDJSON, and the home page is a chat screen with a Zustand store,
a Stop button and auto-scroll. By default the agent is a mock. With `AGENT_PROVIDER=ollama`, a
local model answers, uses a calculator and a search of local documents, and an optional reviewer
agent checks the answer. Tool calls appear as cards in the answer, and the trace column shows the
steps. Answers are shown as markdown, with citation chips, and a small line says who answered. A
failed answer shows its request id, and a retryable failure is retried or gets a Retry button.
Your first message creates a saved conversation, and the address becomes `/chats/[id]`.
Conversations are listed in a sidebar, where they can be opened and deleted. Playwright tests cover
these flows end to end, with a fake Ollama so that no model is needed. The app ships as a container
image and runs in a local Kubernetes cluster.

1. Streaming `POST /api/chat` with a mock agent (done)
2. Chat UI, Zustand state and a stop button (done)
3. Tool cards, trace and a reviewer agent (done)
4. Error and retry states, request ids, idempotency keys (done)
5. Chat history with TanStack Query (done)
6. RAG `search_docs` tool with sources (done)
7. A local model with Ollama (done)
8. End-to-end tests with Playwright (done)
9. Docker, Kubernetes (kind) and architecture notes (done)

## Architecture

```mermaid
flowchart LR
  ui["Browser<br/>React chat UI, Zustand, TanStack Query"]
  subgraph cluster["Kubernetes cluster (kind)"]
    svc["Service"]
    subgraph pod["One pod: Next.js server"]
      pages["Pages: static, ISR, SSR"]
      chat["POST /api/chat"]
      conv["/api/conversations"]
      provider{"AgentProvider"}
      mock["Mock agent"]
      agent["Ollama agent<br/>tools and reviewer"]
      search["BM25 retriever<br/>knowledge/"]
      memory[("In memory<br/>history, idempotency keys")]
    end
  end
  ollama["Ollama, gemma3:4b<br/>outside the cluster"]
  ui -- "HTTP, NDJSON stream" --> svc
  svc --> pages
  svc --> chat
  svc --> conv
  pages --> memory
  conv --> memory
  chat --> memory
  chat --> provider
  provider --> mock
  provider --> agent
  mock --> search
  agent --> search
  agent -- "HTTP" --> ollama
```

`yarn dev` and `docker run` run the same server without the cluster around it.

## Stack

- Next.js (App Router) and React
- Strict TypeScript
- Tailwind CSS v4 with design tokens
- Zustand for client state
- TanStack Query for server state (the conversation list and history)
- Ollama for an optional local model, `gemma3:4b` by default
- A small markdown renderer of our own, which never inserts HTML
- Jest and React Testing Library
- Playwright for end-to-end tests
- ESLint and Prettier
- Docker, and Kubernetes with kind
- GitHub Actions for CI, Dependabot for updates
- Yarn 1 (Classic)

## Getting started

You need Node.js 20.9 or newer.

```bash
yarn install
yarn dev
```

Open http://localhost:3000. Health check: `curl http://localhost:3000/api/health`

### Use a local model (optional)

The default agent is a mock, so tests and CI need no model. To use a real one, install
[Ollama](https://ollama.com) and start it, then pull the model and start the app:

```bash
ollama serve
ollama pull gemma3:4b
AGENT_PROVIDER=ollama yarn dev
```

| Variable          | Default                  | What it does                                           |
| ----------------- | ------------------------ | ------------------------------------------------------ |
| `AGENT_PROVIDER`  | `mock`                   | `mock` or `ollama`. Any other value stops the server.  |
| `OLLAMA_URL`      | `http://127.0.0.1:11434` | Where Ollama listens.                                  |
| `OLLAMA_MODEL`    | `gemma3:4b`              | The model to use.                                      |
| `OLLAMA_REVIEWER` | off                      | `1` adds a second model call that checks every answer. |

The first request is slow while Ollama loads the model. A small model can still make mistakes, and
it sees only the current prompt, not the earlier messages. See
[ADR 0014](docs/adr/0014-agent-providers.md).

### How the Ollama agent works

`gemma3:4b` has no native tool calling, so tools use a text protocol:

1. The model answers, or replies with one line such as
   `TOOL: {"name":"calculator","args":{"expression":"12*7"}}`.
2. An answer is streamed at once. A tool line is held back until it is complete, then checked and
   run, and its result goes back to the model.
3. A broken tool line gets one repair try, shown as a step in the trace. If that fails too, the
   run ends with a retryable `model_bad_output` error.
4. At most 3 tool calls per answer. Source numbers continue across searches, so `[1]` and `[2]`
   always match the Sources list.
5. With `OLLAMA_REVIEWER=1`, a reviewer step checks the answer sentence by sentence against what
   the tools returned. It catches invented facts, not all mistakes: it checks the answer against
   the sources, not against the question.

## Docker

```bash
docker build -t agent-console .
docker run --rm -p 3000:3000 agent-console
```

This runs the mock agent. To use Ollama on your own machine, start it first, then:

```bash
docker run --rm -p 3000:3000 \
  -e AGENT_PROVIDER=ollama \
  -e OLLAMA_URL=http://host.docker.internal:11434 \
  agent-console
```

Inside a container, `127.0.0.1` is the container itself. `host.docker.internal` is the name Docker
Desktop gives your machine. On Linux, add `--add-host=host.docker.internal:host-gateway`, and make
Ollama listen on an address that the container can reach (`OLLAMA_HOST`).

The image holds only the server, the static assets and `knowledge/`, and runs as a non-root user.
Ollama and the model stay outside. The reasons are in
[ADR 0019](docs/adr/0019-container-image.md). CI builds the image, starts it and checks it, without
publishing it.

## Deploy to Kubernetes

You need Docker, [kind](https://kind.sigs.k8s.io) and kubectl.

```bash
./k8s/up.sh
kubectl --context kind-agent-console -n agent-console port-forward service/agent-console 3300:80
```

Open http://localhost:3300. `up.sh` creates the cluster if needed, builds the image, loads it and
applies `k8s/app/`. `./k8s/down.sh` deletes the cluster. To use Ollama on your machine, set
`AGENT_PROVIDER` to `ollama` in `k8s/app/configmap.yaml` and run `up.sh` again.

The app runs as one replica, because history and idempotency keys are in memory. See
[ADR 0020](docs/adr/0020-kubernetes-deployment.md), [what breaks with two replicas](docs/scaling.md)
and [debugging in Kubernetes](docs/debugging-kubernetes.md).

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
yarn e2e            # build, then run the Playwright tests (see Testing)
yarn e2e:ui         # build, then open the Playwright UI to watch and replay tests
```

## Testing

There are three layers. The reasons and the rule for choosing are in
[ADR 0017](docs/adr/0017-test-layers.md).

| Layer                                      | Tool                           | What it proves                           |
| ------------------------------------------ | ------------------------------ | ---------------------------------------- |
| Pure logic (reducer, parsers, BM25, tools) | Jest, `node` environment       | the rules are right, fast, no browser    |
| Components and store wiring                | Jest and React Testing Library | one component works with fake data       |
| User flows                                 | Playwright, real browser       | browser, server and stream work together |

`yarn test` runs Jest only. Tests sit next to the code they cover.

### End-to-end tests

The tests are in `e2e/`. Install the browser once, then run them:

```bash
yarn playwright install chromium
yarn e2e
```

`yarn e2e` builds the app first, because the tests use the production build. Playwright then starts
two servers from that build:

| Port   | What                                                                           |
| ------ | ------------------------------------------------------------------------------ |
| `3100` | the app with the mock agent, used by most tests                                |
| `3101` | the app with `AGENT_PROVIDER=ollama` and the reviewer on, for `ollama.spec.ts` |
| `3200` | a fake Ollama that the Ollama tests start themselves                           |

The fake Ollama plays the replies that each test scripts, and records every request, so the tool
loop, the repair step, the reviewer, errors and Stop are tested without a model
([ADR 0018](docs/adr/0018-fake-ollama.md)). The tests run one at a time, because the servers keep
their state in memory.

To watch the tests, use `yarn e2e:ui`. It opens the Playwright UI, where you can replay each step
and see the page at that moment. To run one test after a build, use
`yarn playwright test -g "Stop cuts"`. A single project can be chosen with
`--project=chromium-ollama`.

CI runs the same tests in a separate job. When it fails, download the `playwright-report` artifact
from the run, unzip it and open it with `yarn playwright show-report <folder>`. It has the trace of
every failed test.

## Debugging

`yarn dev --inspect` opens the Node inspector. In VS Code, the launch configs in `.vscode` attach to
the server ("Attach to Next.js server") or debug the page in Chrome ("Debug Next.js in Chrome"). For the cluster, see
[Debugging in Kubernetes](docs/debugging-kubernetes.md).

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

The `start` event may carry `provider: { name, model? }`. The route adds it, and the chat shows it
under each finished answer. An old client ignores it. The reasons are in
[ADR 0016](docs/adr/0016-provider-label.md). The Ollama agent adds the error codes
`ollama_unreachable`, `ollama_failed` and `model_bad_output`, which can be retried, and
`model_not_found`, which cannot.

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
| `/`           | static + client island         | the page time is the build time; the chat box has its own |
| `/about`      | static (SSG)                   | time is the build time                                    |
| `/knowledge`  | ISR, `revalidate = 60`         | lists the documents; time changes at most once a minute   |
| `/chats/[id]` | SSR, `force-dynamic`, hydrated | time is "now"; the saved messages are already in the HTML |

Use `yarn build && yarn start` to see this. In `yarn dev` every page renders on every request.

## Project layout

```
.github/workflows/ci.yml   CI: format, lint, types, tests, build, Playwright, and the image
.github/dependabot.yml     weekly updates for packages and actions
docs/adr/                  architecture decision records
knowledge/                 markdown documents the agent can search
e2e/                       Playwright tests, the fake Ollama and the test helpers
src/app/                   routes: /, /about, /knowledge, /chats/[id]
src/app/api/               route handlers: /api/health, /api/chat (streaming), /api/conversations
src/app/globals.css        Tailwind import and design tokens
src/components/            render badge, composer, sidebar, nav links, conversation list and chat,
                           home chat, chat screen, message list and item, markdown, cited answer,
                           provider label, thinking dots, tool-call card, trace panel and timeline,
                           document list
src/lib/                   shared helpers (render time, assertNever)
src/lib/agent/             events, NDJSON writer and reader, chat client, the provider interface
                           with the mock agent and the Ollama agent (client, tool protocol, tool
                           runner, reviewer prompt)
src/lib/markdown/          the markdown parser: blocks and inline text
src/lib/chat/              Zustand chat store, answer reducer, trace (steps and tool calls)
src/lib/conversations/     conversation repository (in memory), API client, query keys
src/lib/rag/               chunker, BM25 retriever and document list
eslint.config.mjs          ESLint flat config
.prettierrc.json           Prettier options and the Tailwind plugin
jest.config.mjs            Jest config built on next/jest
jest.setup.ts              loads the jest-dom matchers
playwright.config.ts       Playwright config: two servers, two projects
Dockerfile                 multi-stage build of the production image
k8s/                       kind config, Kubernetes manifests, up and down scripts
src/instrumentation.ts     checks the settings when the server starts
```

Tests sit next to the code they cover, as `*.test.ts(x)`.

## Decisions

The reasons behind the main choices are in [docs/adr](docs/adr/README.md).

## Conventions

Commit messages: `[Phase N] type(scope): subject`, for example
`[Phase 0] chore: scaffold Next.js`. Each finished phase gets a git tag, for example
`phase-0-foundation`, `phase-1-streaming`, `phase-2-chat-ui`, `phase-3-trace-and-tools`,
`phase-4-error-retry`, `phase-5-history`, `phase-6-rag`, `phase-7-ollama`, `phase-8-tests` and `phase-9-deploy`.

## License

MIT, see [LICENSE](LICENSE).
