# 0021. Conversation history in Postgres

- Status: Accepted
- Date: 2026-12-24

## Context

History in memory is lost on every restart or deploy, and each replica would have its own
([ADR 0012](0012-conversation-history.md)). The public demo should keep chats across deploys.

## Decision

- One `ConversationRepository` contract with two implementations. Postgres when `DATABASE_URL` is
  set, memory otherwise, so `yarn dev` and the browser tests need no database.
- The `pg` library with plain SQL, without an ORM: two tables and a few queries.
- Exchanges have their own table. Saving one is a single statement, so two saves cannot overwrite
  each other.
- The server creates the tables on first use.
- A failed save does not break the answer. It is logged.
- The same contract tests run against both. CI starts a Postgres for them, through
  `TEST_DATABASE_URL`.

## Consequences

- There are no migrations. The first change to a table will need them.
- The health check does not check the database.
- Idempotency keys are still in memory, so the app still runs as one replica.
