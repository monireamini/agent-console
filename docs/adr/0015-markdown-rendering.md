# 0015 Rendering markdown in answers

## Status

Accepted

## Context

A model answers in markdown: `**bold**`, `*` lists, headings, code. Shown as plain text, it is
hard to read. The text comes from a model, so it must be treated as untrusted.

## Decision

- **Our own small renderer**, in two steps. Pure functions turn the text into a tree
  (`parseBlocks`, `parseInline`). A component turns the tree into React elements.
- **No HTML is ever inserted.** Every piece is a React element, so `<b>` in the text is shown as
  text. A link opens only if it starts with `http://`, `https://` or `mailto:`, and it opens in a
  new tab with `rel="noopener noreferrer"`.
- **Citations keep working.** The renderer gives the plain text between markers to a function.
  `CitedAnswer` uses it to make the `[1]` chips, also inside bold text and lists.
- **Half an answer is fine.** An unclosed `**` or code fence stays text or runs to the end, and
  becomes formatted when the rest streams in.
- **Why not `react-markdown`?** It is the usual choice, and a real product should use it with a
  sanitizer. It is ESM only, and Jest needs a long list of exceptions for its sub-packages. Our own
  version is small, tested and easy to explain.

## Consequences

- Not supported: tables, images, HTML, footnotes, reference links, and `Title` over `===`.
  They show as plain text.
- Only `*` makes italics, not `_`, so `snake_case` is safe.
- Nested lists work by indentation of 2 spaces or more.
- The answer is parsed again for every token. That is fast for chat-sized text.
- Only agent answers are rendered. Your own messages stay plain text.
