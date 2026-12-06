# 0002. Strict TypeScript

- Status: Accepted
- Date: 2026-12-06

## Context

Agent output arrives as a stream of events, and data from a model or an API can be incomplete or
wrong. Silent assumptions about its shape turn into bugs at runtime.

## Decision

Turn on `strict` and `noUncheckedIndexedAccess` in `tsconfig.json`. ESLint also asks for
`import type` for type-only imports, and its TypeScript rules flag explicit `any`.

## Consequences

- Reading `array[0]` gives `T | undefined`, so missing values must be handled on purpose.
- A little more code, but fewer surprises at runtime.
- Refactoring is safer, because the compiler finds what broke.
