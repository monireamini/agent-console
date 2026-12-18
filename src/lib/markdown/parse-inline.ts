// The inline part of markdown: `code`, **bold**, *italic* and [links](https://...).
export type Inline =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

// One pattern with four alternatives. The first one that fits at a position wins, so `**` is
// tried before `*`. An unclosed marker (half of a streaming "**Hel") fits nothing: it stays text.
// Only `*` makes italics, so snake_case_names are left alone.
const INLINE = /`([^`\n]+)`|\*\*([^*\n]+?)\*\*|\*([^*\s][^*\n]*?)\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

// Only these can be opened from a link. "javascript:" and the like stay plain text.
const SAFE_HREF = /^(https?:\/\/|mailto:)/i;

export function parseInline(text: string): Inline[] {
  const nodes: Inline[] = [];
  let last = 0;

  for (const match of text.matchAll(INLINE)) {
    const [raw = "", code, strong, em, label, href] = match;
    const start = match.index ?? 0;
    if (start > last) nodes.push({ type: "text", text: text.slice(last, start) });

    if (code !== undefined) {
      nodes.push({ type: "code", text: code });
    } else if (strong !== undefined) {
      nodes.push({ type: "strong", children: parseInline(strong) });
    } else if (em !== undefined) {
      nodes.push({ type: "em", children: parseInline(em) });
    } else if (label !== undefined && href !== undefined && SAFE_HREF.test(href)) {
      nodes.push({ type: "link", href, children: parseInline(label) });
    } else {
      nodes.push({ type: "text", text: raw });
    }
    last = start + raw.length;
  }

  if (last < text.length) nodes.push({ type: "text", text: text.slice(last) });
  return nodes;
}
