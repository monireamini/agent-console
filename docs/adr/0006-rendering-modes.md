# 0006. Rendering mode per route

- Status: Accepted, updated in Phase 5 (see the end)
- Date: 2026-12-06

## Context

Different pages have different needs. Some never change, some change slowly, and some depend on
the request. The project should also show these differences clearly.

## Decision

- `/` and `/about` are static. `/` has a client island (the composer).
- `/knowledge` uses ISR with `revalidate = 60`.
- `/chats/[id]` is rendered on the server for every request (`force-dynamic`).
  ~~A slow part streams in behind `<Suspense>`.~~ Removed in Phase 5, see the Update below.
- `/api/health` is always dynamic, so a health probe reflects the real state of the app.
- Each page shows its rendering mode and render time, so the behavior can be checked in the browser.

## Consequences

- Static and ISR pages are fast and cheap. After the revalidate window, one visit still gets the
  old page while Next re-renders in the background.
- Dynamic pages cost server time on every request.
- Use `yarn build && yarn start` to see real behavior. In `yarn dev` every page renders every time.

## Update (Phase 5)

`/chats/[id]` now reads the saved conversation on the server and sends it to the browser inside the
HTML ([ADR 0012](0012-conversation-history.md)). The Suspense demo with the slow trace was removed.
The other routes are unchanged.
