# 0004. Testing strategy

- Status: Accepted
- Date: 2026-12-06

## Context

We want fast feedback while writing code, and tests that describe behavior and do not break when
styling or internals change. Jest cannot render async Server Components.

## Decision

- Unit and component tests use Jest (through `next/jest`) and React Testing Library with
  `user-event`. Test files sit next to the code, as `*.test.ts(x)`.
- Tests find elements by role and accessible name, and check behavior (text, `disabled`,
  `aria-current`), not CSS classes.
- Route handlers are tested as plain functions, in the `node` environment.
- Full pages and streaming flows are tested end to end with Playwright (planned, Phase 8; see
  the Update below).

## Consequences

- Unit tests are fast and run in CI on every change.
- Framework hooks that need a runtime (such as `usePathname`) are mocked at the module level.
- End-to-end tests are slower and arrive later in the project.

## Update 2026-12-20

Phase 8 added Playwright. [0017](0017-test-layers.md) says which test belongs to which layer.
The Jest decisions above still stand.
