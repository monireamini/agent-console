# Conversation history

Saved conversations can be listed, opened and deleted.

## Repository

Conversations are kept in memory behind a repository. It returns copies, and it works for one
server instance only. A restart clears it.

## Saving an exchange

The server saves the prompt and the answer when the run ends. The exchange id is the idempotency
key, so a retry replaces the failed exchange instead of adding a second one.

## Opening a saved chat

The detail page is rendered on the server. It reads the repository, puts the data into the query
cache and sends it to the browser with a hydration boundary.

## Optimistic delete

A deleted conversation leaves the list at once. If the request fails, the old list is restored,
and in both cases the list is fetched again.
