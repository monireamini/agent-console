# 0005. Linting, formatting and CI

- Status: Accepted
- Date: 2026-12-06

## Context

Style arguments and small mistakes should be caught by tools, not by people in reviews. The main
branch should never be broken.

## Decision

- ESLint (flat config) checks for bugs, using `eslint-config-next` and two extra rules.
- Prettier only formats. `eslint-config-prettier` is last in the ESLint config, so the two tools
  never disagree.
- GitHub Actions runs the read-only checks on every push to `main` and every pull request: format
  check, lint, type check, tests and a build. It installs with `--frozen-lockfile`. (CI now does
  more, see the Update below.)
- Dependabot opens weekly pull requests for outdated packages and actions. CI tests each one.

## Consequences

- Formatting is automatic: run `yarn format` before committing.
- CI fails on unformatted or broken code, so problems are found early.
- Dependency updates need a quick review, and sometimes a decision to ignore a version.

## Update 2026-12-27

CI also runs the browser tests and builds the image. On a push to `main`, after all of these pass,
it deploys to the live demo.
