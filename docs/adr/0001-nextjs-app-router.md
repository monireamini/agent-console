# 0001. Next.js App Router, Server Components by default

- Status: Accepted
- Date: 2026-12-06

## Context

The app needs server-rendered pages, streamed responses and HTTP endpoints for the agent (from
Phase 1). Most of a chat UI is static layout. Only a few parts need state in the browser.

## Decision

Use the Next.js App Router. Pages and layouts are Server Components. We add `"use client"` only to
small interactive parts: the composer, the navigation links and, later, the chat UI.

## Consequences

- Less JavaScript is sent to the browser.
- The line between server and client code is explicit.
- Client components are still rendered once on the server, then hydrated.
- Hooks and browser APIs cannot be used in Server Components.
- Jest cannot render async Server Components, so end-to-end tests cover those pages (see 0004).
