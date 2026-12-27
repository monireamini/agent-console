# Architecture decision records

An ADR is a short note about one decision: what we chose, why, and what it costs.
Later, we can read the reasoning instead of guessing it.

Each file has four parts: Status, Context, Decision, Consequences.
A decision is not rewritten. If it changes, a new ADR replaces it and the old one is marked
"Superseded".

An ADR records a decision as it was made. If something changed later, an **Update** section at the
end says so, and it wins over the text above it.

- [0001 Next.js App Router, Server Components by default](0001-nextjs-app-router.md)
- [0002 Strict TypeScript](0002-strict-typescript.md)
- [0003 Tailwind CSS v4 with design tokens](0003-tailwind-design-tokens.md)
- [0004 Testing strategy](0004-testing-strategy.md)
- [0005 Linting, formatting and CI](0005-lint-format-ci.md)
- [0006 Rendering mode per route](0006-rendering-modes.md)
- [0007 Streaming protocol: NDJSON over fetch](0007-streaming-protocol.md)
- [0008 State management: a Zustand store for the chat](0008-state-management.md)
- [0009 Trace events: steps and tool calls](0009-trace-events.md)
- [0010 Reviewer agent: tokens belong to a step](0010-reviewer-agent.md)
- [0011 Errors, request ids and safe retries](0011-errors-and-retries.md)
- [0012 Conversation history and server state](0012-conversation-history.md)
- [0013 Retrieval: keyword search over local documents](0013-retrieval.md)
- [0014 Agent providers and a prompt-based tool protocol](0014-agent-providers.md)
- [0015 Rendering markdown in answers](0015-markdown-rendering.md)
- [0016 Which provider answered](0016-provider-label.md)
- [0017 Test layers: Jest and Playwright](0017-test-layers.md)
- [0018 Testing the Ollama provider with a fake Ollama](0018-fake-ollama.md)
- [0019 Container image](0019-container-image.md)
- [0020 Kubernetes deployment](0020-kubernetes-deployment.md)
- [0021 Conversation history in Postgres](0021-postgres-history.md)
- [0022 Embeddings with Ollama](0022-embeddings.md)
