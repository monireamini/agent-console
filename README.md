# Agent Console

A small web UI for an LLM agent, built to practice and show the front-end side of AI products:

- token-by-token streaming with real cancellation
- tool calls and a step-by-step trace of what the agent did
- error and retry states
- a small RAG tool that shows its sources

This is a learning and showcase project, not a production system.

## Stack

Next.js (App Router), React, strict TypeScript and Tailwind CSS v4. More tools are added phase by phase.

## Run it

```bash
yarn install
yarn dev          # http://localhost:3000
yarn build        # production build, prints which routes are static or dynamic
yarn typecheck
yarn lint         # ESLint (Next.js core-web-vitals + TypeScript rules)
yarn format       # Prettier, with Tailwind class sorting
yarn format:check # what CI runs: fails if a file is not formatted
yarn test         # Jest + React Testing Library
yarn test:watch   # re-run tests on every change
```

Health check: `curl http://localhost:3000/api/health`

## Project layout

```
src/app/layout.tsx           root layout (html and body)
src/app/page.tsx             the "/" page
src/app/globals.css          Tailwind import and design tokens (colors, radius, fonts)
postcss.config.mjs           enables Tailwind
eslint.config.mjs            ESLint flat config
.prettierrc.json             Prettier options and the Tailwind plugin
jest.config.mjs              Jest config built on next/jest
jest.setup.ts                loads the jest-dom matchers
src/__tests__/               tests that are not tied to one file
*.test.ts(x)                 tests live next to the code they cover
src/app/api/health/route.ts  GET /api/health
```

## Commit convention

`[Phase N] type(scope): subject`, for example `[Phase 0] chore: scaffold Next.js`.
Each finished phase gets a git tag, for example `phase-0-foundation`.

## Pages and rendering modes

Every page shows how it was rendered and when. Compare the time with the mode.

| Route         | Mode                           | What to notice                                   |
| ------------- | ------------------------------ | ------------------------------------------------ |
| `/`           | static + client island         | time is the build time; the composer is hydrated |
| `/about`      | static (SSG)                   | time is the build time                           |
| `/knowledge`  | ISR, `revalidate = 60`         | time changes at most once a minute               |
| `/chats/[id]` | SSR, `force-dynamic`, Suspense | time is "now"; the trace streams in 1.5 s later  |

Use `yarn build && yarn start` to see this. In `yarn dev` every page renders on every request.

## CI

`.github/workflows/ci.yml` runs on every push to `main` and on every pull request: format check,
lint, type check, tests and a production build. Run the same checks locally with:

```bash
yarn format:check && yarn lint && yarn typecheck && yarn test && yarn build
```
