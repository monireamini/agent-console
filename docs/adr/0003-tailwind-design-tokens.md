# 0003. Tailwind CSS v4 with design tokens

- Status: Accepted
- Date: 2026-12-06

## Context

The UI is dark only and follows one visual style. Colors, radii and fonts must stay consistent, and
changing the look later should be easy.

## Decision

Use Tailwind CSS v4 with its CSS-first configuration. All design tokens (colors, radii, fonts) are
defined once in an `@theme` block in `src/app/globals.css`. Components use the generated classes
such as `bg-canvas` and `rounded-chip`, never raw color values. The font is self-hosted with
`@fontsource`, so the page makes no request to an external font service.

## Consequences

- Changing the design means editing one block.
- Class lists in the markup can get long. `prettier-plugin-tailwindcss` keeps them in a fixed order.
- No `tailwind.config.js` exists. The Prettier plugin is pointed at the CSS file instead.
