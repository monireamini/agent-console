# Pages and project layout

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
src/lib/rag/               chunker, BM25 and embedding retrievers, document list
eslint.config.mjs          ESLint flat config
.prettierrc.json           Prettier options and the Tailwind plugin
jest.config.mjs            Jest config built on next/jest
jest.setup.ts              loads the jest-dom matchers
playwright.config.ts       Playwright config: two servers, two projects
Dockerfile                 multi-stage build of the production image
k8s/                       kind config, Kubernetes manifests, up and down scripts
src/instrumentation.ts     checks the settings when the server starts
src/instrumentation-node.ts  the Node.js part of those checks
src/lib/commit.json        the commit shown under the app name, written by CI on deploy
```

Tests sit next to the code they cover, as `*.test.ts(x)`.
