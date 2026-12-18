// The block part of markdown: paragraphs, headings, lists, code, quotes and rules.
// Pure functions: text in, a small tree out. Nothing here knows about React.
export type Block =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: number; text: string }
  | { type: "code"; text: string }
  | { type: "rule" }
  | { type: "quote"; blocks: Block[] }
  // Each item is a list of blocks: its own text first, then anything nested inside it.
  | { type: "list"; ordered: boolean; start: number; items: Block[][] };

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6})\s+(.+?)\s*$/;
const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^\s*>\s?(.*)$/;
const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

function isBlank(line: string | undefined): boolean {
  return (line ?? "").trim() === "";
}

function startsBlock(line: string): boolean {
  return (
    FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || ITEM.test(line)
  );
}

// Reads one list that starts at `start`. Returns the list and the index of the first line after it.
function parseList(lines: string[], start: number): [Block, number] {
  const [, space = "", marker = ""] = ITEM.exec(lines[start] ?? "") ?? [];
  const base = space.length;
  const ordered = /^\d/.test(marker);
  const items: Block[][] = [];
  let i = start;

  while (i < lines.length) {
    // Blank lines between two items of the same list are allowed.
    let next = i;
    while (next < lines.length && isBlank(lines[next])) next += 1;
    const match = ITEM.exec(lines[next] ?? "");
    const [, itemSpace = "", , content = ""] = match ?? [];
    // A deeper item belongs to the item above it, a shallower one to an outer list.
    if (!match || itemSpace.length < base || itemSpace.length >= base + 2) break;

    // Everything indented under the item is nested content: read it as blocks of its own.
    const nested: string[] = [];
    i = next + 1;
    while (i < lines.length) {
      const line = lines[i] ?? "";
      if (isBlank(line)) {
        let after = i;
        while (after < lines.length && isBlank(lines[after])) after += 1;
        // A blank line belongs to the item only if more indented text follows it.
        if (after >= lines.length || indentOf(lines[after] ?? "") < base + 2) break;
        nested.push("");
      } else {
        if (indentOf(line) < base + 2) break;
        nested.push(line.slice(base + 2));
      }
      i += 1;
    }
    items.push([{ type: "paragraph", text: content }, ...parseBlocks(nested.join("\n"))]);
  }

  const first = Number.parseInt(marker, 10);
  return [{ type: "list", ordered, start: ordered ? first : 1, items }, i];
}

export function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (isBlank(line)) {
      i += 1;
      continue;
    }

    if (FENCE.test(line)) {
      const body: string[] = [];
      i += 1;
      // An unclosed fence runs to the end: the closing line may not have streamed in yet.
      while (i < lines.length && !FENCE.test(lines[i] ?? "")) {
        body.push(lines[i] ?? "");
        i += 1;
      }
      i += 1;
      blocks.push({ type: "code", text: body.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1]?.length ?? 1, text: heading[2] ?? "" });
      i += 1;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: "rule" });
      i += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i] ?? "")) {
        inner.push(QUOTE.exec(lines[i] ?? "")?.[1] ?? "");
        i += 1;
      }
      blocks.push({ type: "quote", blocks: parseBlocks(inner.join("\n")) });
      continue;
    }

    if (ITEM.test(line)) {
      const [list, next] = parseList(lines, i);
      blocks.push(list);
      i = next;
      continue;
    }

    // A paragraph runs until a blank line or the start of another block.
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      !isBlank(lines[i]) &&
      (paragraph.length === 0 || !startsBlock(lines[i] ?? ""))
    ) {
      paragraph.push((lines[i] ?? "").trim());
      i += 1;
    }
    blocks.push({ type: "paragraph", text: paragraph.join("\n") });
  }

  return blocks;
}
