# State in the client

Live chat state and server data are kept in different tools.

## Zustand store

The messages of an open chat live in a Zustand store. The function that streams the chat is
injected into the store, so tests can replace it. Components select small pieces of state to
avoid extra renders.

## One shared reducer

A pure function applies each agent event to an answer. The browser uses it for the live chat and
the server uses it to build the saved answer, so both always agree.

## Server state

The conversation list and saved conversations belong to the server. TanStack Query caches them,
refetches them when they are stale and runs the create and delete mutations.
