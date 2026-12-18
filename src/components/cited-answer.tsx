import { useState } from "react";
import type { Source } from "@/lib/agent/events";
import { Markdown } from "./markdown";

// "[2]" -> 1. Anything that does not point at a source stays ordinary text.
function citedIndex(part: string, count: number): number | null {
  const number = Number(/^\[(\d+)\]$/.exec(part)?.[1]);
  return number >= 1 && number <= count ? number - 1 : null;
}

// The answer text with its citation chips, and the list of sources under it. The open source
// lives here because both the chips and the list change it.
export function CitedAnswer({ text, sources }: { text: string; sources: Source[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // Called for the plain text between markdown markers. The brackets in the pattern keep the
  // citation markers in the result of split.
  function renderCitations(chunk: string) {
    return chunk.split(/(\[\d+\])/).map((part, position) => {
      const index = citedIndex(part, sources.length);
      if (index === null) return part;
      return (
        <button
          key={position}
          type="button"
          aria-label={`Show source ${index + 1}`}
          onClick={() => setOpenIndex(index)}
          className="rounded bg-chip px-1.5 align-text-top text-xs text-ink hover:bg-line"
        >
          {index + 1}
        </button>
      );
    });
  }

  return (
    <>
      <Markdown text={text} renderText={renderCitations} />
      {sources.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-muted">Sources</p>
          <ol aria-label="Sources">
            {sources.map((source, index) => {
              const open = openIndex === index;
              return (
                <li key={source.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenIndex(open ? null : index)}
                    className={`flex w-full gap-2 rounded-chip border px-2 py-1 text-left text-sm ${
                      open ? "border-line-focus bg-chip" : "border-transparent hover:bg-chip"
                    }`}
                  >
                    <span className="text-muted">{index + 1}</span>
                    <span className="min-w-0">
                      <span className="block">{source.title}</span>
                      {open && <span className="block text-muted">{source.snippet}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </>
  );
}
