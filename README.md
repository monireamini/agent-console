# Agent Console

[![CI](https://github.com/monireamini/agent-console/actions/workflows/ci.yml/badge.svg)](https://github.com/monireamini/agent-console/actions/workflows/ci.yml)

A web UI for an LLM agent: it streams the answer, shows every step the agent takes, and recovers
from failures. I built it to practice the front-end side of AI products. It is a showcase, not a
production system.

**[Try the live demo](https://agent-console-e1081b29.reverhost.com).** It runs the mock agent, so it
is free and predictable. On my machine, the same UI runs on a real model with
[Ollama](#use-a-local-model-optional). Your chats are private to your browser and removed after 24
hours. The server sleeps when idle, so the first visit can take a moment.

![A chat with a calculator call, a document search with its sources, and the trace column](docs/images/demo.gif)

- token-by-token streaming with real cancellation
- tool calls and a step-by-step trace
- a reviewer agent that checks the answer (multi-agent)
- error and retry states, request ids and idempotency keys
- a small RAG tool that shows its sources
- Jest, React Testing Library and Playwright tests, with CI
- a Docker image that runs in a local Kubernetes cluster

## Quick start

You need Node.js 20.9 or newer. No model and no API key are needed: the default agent is a mock.

```bash
yarn install
yarn dev
```

Open http://localhost:3000 and try these prompts:

| Prompt                      | What you see                            |
| --------------------------- | --------------------------------------- |
| `What is 12*7?`             | a calculator tool call and the trace    |
| `How does streaming work?`  | a document search with its sources      |
| `/crash-once What is 12*7?` | a failure mid-answer and a Retry button |

Health check: `curl http://localhost:3000/api/health`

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
      search["Retriever: BM25 or embeddings<br/>knowledge/"]
      memory[("In memory<br/>idempotency keys, history")]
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

`yarn dev` and `docker run` run the same server without the cluster around it. With
`DATABASE_URL` set, history goes to Postgres instead of memory, which is how the live demo runs.

## How the agent works

The mock and the Ollama agent send the same events, so the UI does not change between them. With
Ollama, `gemma3:4b` has no native tool calling, so tools use a text protocol:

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

## Known limits

- One replica: idempotency keys are in memory ([what breaks with two](docs/scaling.md)).
- Conversations are removed after 24 hours. Without Postgres, a restart also empties them.
- No accounts or authentication. A cookie keeps each browser’s chats apart.
- Embeddings are used only with Ollama. The demo uses keyword search (BM25). Vectors are kept in
  memory and computed again after a restart.
- CI deploys `main` to the live demo after all checks pass. It does not push the image to a registry
  or deploy to Kubernetes.
- The local model is small: it can make mistakes, and it sees only the current prompt.

## Stack

- Next.js (App Router) and React
- Strict TypeScript
- Tailwind CSS v4 with design tokens
- Zustand for client state
- TanStack Query for server state (the conversation list and history)
- Postgres with `pg` for history (optional)
- Ollama for an optional local model, `gemma3:4b` by default
- A small markdown renderer of our own, which never inserts HTML
- Jest and React Testing Library
- Playwright for end-to-end tests
- ESLint and Prettier
- Docker, and Kubernetes with kind
- GitHub Actions for CI, Dependabot for updates
- Yarn 1 (Classic)

## Use a local model (optional)

Tests and CI use no model. To use a real one, install
[Ollama](https://ollama.com) and start it, then pull the model and start the app:

```bash
ollama serve
ollama pull gemma3:4b
ollama pull nomic-embed-text
AGENT_PROVIDER=ollama yarn dev
```

| Variable          | Default                  | What it does                                           |
| ----------------- | ------------------------ | ------------------------------------------------------ |
| `AGENT_PROVIDER`  | `mock`                   | `mock` or `ollama`. Any other value stops the server.  |
| `OLLAMA_URL`      | `http://127.0.0.1:11434` | Where Ollama listens.                                  |
| `OLLAMA_MODEL`    | `gemma3:4b`              | The model to use.                                      |
| `OLLAMA_REVIEWER` | off                      | `1` adds a second model call that checks every answer. |

The first request is slow while Ollama loads the model. See
[ADR 0014](docs/adr/0014-agent-providers.md). Document search uses `nomic-embed-text` and falls back
to keyword search if that model is missing ([ADR 0022](docs/adr/0022-embeddings.md)).

## Keep history in Postgres (optional)

```bash
docker run -d --name agent-console-db -e POSTGRES_PASSWORD=postgres -p 5433:5432 postgres:17-alpine
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres yarn dev
```

The app creates its tables on first use. See [ADR 0021](docs/adr/0021-postgres-history.md).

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

## Testing

There are three layers. The reasons and the rule for choosing are in
[ADR 0017](docs/adr/0017-test-layers.md).

| Layer                                      | Tool                           | What it proves                           |
| ------------------------------------------ | ------------------------------ | ---------------------------------------- |
| Pure logic (reducer, parsers, BM25, tools) | Jest, `node` environment       | the rules are right, fast, no browser    |
| Components and store wiring                | Jest and React Testing Library | one component works with fake data       |
| User flows                                 | Playwright, real browser       | browser, server and stream work together |

`yarn test` runs Jest only. Tests sit next to the code they cover. Set `TEST_DATABASE_URL` to run
the repository tests against Postgres too, as CI does.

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

## Debugging

`yarn dev --inspect` opens the Node inspector. In VS Code, the launch configs in `.vscode` attach to
the server ("Attach to Next.js server") or debug the page in Chrome ("Debug Next.js in Chrome"). For the cluster, see
[Debugging in Kubernetes](docs/debugging-kubernetes.md).

## More

- [API: streaming and conversations](docs/api.md)
- [Pages, rendering modes and project layout](docs/project-layout.md)
- [Architecture decision records](docs/adr/README.md)
- [What breaks with two replicas](docs/scaling.md)
- [Debugging in Kubernetes](docs/debugging-kubernetes.md)

The project was built in ten phases, tagged `phase-0-foundation` to `phase-9-deploy`. Commit
messages look like `[Phase N] type(scope): subject`.

## License

MIT, see [LICENSE](LICENSE).
